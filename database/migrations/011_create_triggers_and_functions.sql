-- 011_create_triggers_and_functions.sql
-- Transactional inventory ledger, refund/financial reconciliation, and auth deactivation triggers.

-- 1. Automatically deactivate application user if Supabase Auth link is removed.
CREATE OR REPLACE FUNCTION public.sync_unlinked_user_inactive()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.auth_user_id IS NOT NULL AND NEW.auth_user_id IS NULL THEN
    NEW.is_active := false;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_users_deactivate_on_unlink
  BEFORE UPDATE OF auth_user_id ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_unlinked_user_inactive();

-- 2. Transactional dual-bucket inventory movement applier.
-- Locks the inventory row (SELECT ... FOR UPDATE), validates idempotency & non-negative balances,
-- updates inventory.quantity_available / quantity_reserved, and appends an immutable ledger row.
CREATE OR REPLACE FUNCTION public.apply_inventory_movement(
  p_business_id UUID,
  p_inventory_id UUID,
  p_movement_type VARCHAR,
  p_available_delta INTEGER,
  p_reserved_delta INTEGER,
  p_idempotency_key VARCHAR DEFAULT NULL,
  p_reference_type VARCHAR DEFAULT NULL,
  p_reference_id UUID DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_created_by_user_id UUID DEFAULT NULL
)
RETURNS public.inventory_movements
LANGUAGE plpgsql
AS $$
DECLARE
  v_inv public.inventory%ROWTYPE;
  v_existing public.inventory_movements%ROWTYPE;
  v_new_avail INTEGER;
  v_new_res INTEGER;
  v_inserted public.inventory_movements%ROWTYPE;
BEGIN
  IF p_idempotency_key IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.inventory_movements
    WHERE business_id = p_business_id AND idempotency_key = p_idempotency_key;

    IF FOUND THEN
      RAISE EXCEPTION 'Duplicate inventory movement idempotency_key: %', p_idempotency_key
        USING ERRCODE = 'unique_violation';
    END IF;
  END IF;

  SELECT * INTO v_inv
  FROM public.inventory
  WHERE business_id = p_business_id AND id = p_inventory_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory record % not found for business %', p_inventory_id, p_business_id
      USING ERRCODE = 'no_data_found';
  END IF;

  v_new_avail := v_inv.quantity_available + p_available_delta;
  v_new_res := v_inv.quantity_reserved + p_reserved_delta;

  IF v_new_avail < 0 OR v_new_res < 0 THEN
    RAISE EXCEPTION 'Insufficient inventory balance (available=%, reserved=%)', v_new_avail, v_new_res
      USING ERRCODE = 'check_violation';
  END IF;

  UPDATE public.inventory
  SET
    quantity_available = v_new_avail,
    quantity_reserved = v_new_res,
    last_restocked_at = CASE
      WHEN p_movement_type IN ('opening_balance', 'inbound') THEN now()
      ELSE last_restocked_at
    END
  WHERE business_id = p_business_id AND id = p_inventory_id;

  INSERT INTO public.inventory_movements (
    business_id,
    inventory_id,
    movement_type,
    idempotency_key,
    available_delta,
    reserved_delta,
    available_balance_after,
    reserved_balance_after,
    reference_type,
    reference_id,
    notes,
    created_by_user_id
  ) VALUES (
    p_business_id,
    p_inventory_id,
    p_movement_type,
    p_idempotency_key,
    p_available_delta,
    p_reserved_delta,
    v_new_avail,
    v_new_res,
    p_reference_type,
    p_reference_id,
    p_notes,
    p_created_by_user_id
  )
  RETURNING * INTO v_inserted;

  RETURN v_inserted;
END;
$$;

-- 3. Cross-row refund & COGS snapshot validator trigger on sales_records.
-- Locks the parent order_item row to prevent concurrent over-refunding or excess returns.
CREATE OR REPLACE FUNCTION public.validate_sales_record_entry()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_item public.order_items%ROWTYPE;
  v_existing_refund_rev NUMERIC(12, 2);
  v_existing_refund_qty INTEGER;
  v_max_refundable NUMERIC(12, 2);
BEGIN
  IF NEW.cogs_amount <> (NEW.quantity * NEW.unit_cost_snapshot) THEN
    RAISE EXCEPTION 'cogs_amount (%) must equal quantity * unit_cost_snapshot (%)',
      NEW.cogs_amount, (NEW.quantity * NEW.unit_cost_snapshot)
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.gross_profit <> (NEW.gross_revenue - NEW.cogs_amount) THEN
    RAISE EXCEPTION 'gross_profit (%) must equal gross_revenue - cogs_amount (%)',
      NEW.gross_profit, (NEW.gross_revenue - NEW.cogs_amount)
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.record_type = 'refund' THEN
    SELECT * INTO v_item
    FROM public.order_items
    WHERE business_id = NEW.business_id AND id = NEW.order_item_id
    FOR UPDATE;

    v_max_refundable := v_item.line_total - v_item.discount_allocated;

    SELECT
      COALESCE(SUM(ABS(gross_revenue)), 0),
      COALESCE(SUM(ABS(quantity)), 0)
    INTO v_existing_refund_rev, v_existing_refund_qty
    FROM public.sales_records
    WHERE business_id = NEW.business_id
      AND order_item_id = NEW.order_item_id
      AND record_type = 'refund'
      AND id <> NEW.id;

    IF (v_existing_refund_rev + ABS(NEW.gross_revenue)) > v_max_refundable THEN
      RAISE EXCEPTION 'Cumulative merchandise refunds (%) exceed refundable item amount (%)',
        (v_existing_refund_rev + ABS(NEW.gross_revenue)), v_max_refundable
        USING ERRCODE = 'check_violation';
    END IF;

    IF (v_existing_refund_qty + ABS(NEW.quantity)) > v_item.quantity THEN
      RAISE EXCEPTION 'Cumulative returned quantity (%) exceeds sold quantity (%)',
        (v_existing_refund_qty + ABS(NEW.quantity)), v_item.quantity
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_sales_records_validate
  BEFORE INSERT OR UPDATE ON public.sales_records
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_sales_record_entry();

-- 4. Transactional refund processor distinguishing financial refunds from physical returns.
-- Financial-only refunds (p_returned_qty = 0) never modify inventory.
CREATE OR REPLACE FUNCTION public.process_item_refund(
  p_business_id UUID,
  p_order_id UUID,
  p_order_item_id UUID,
  p_merchandise_refund NUMERIC(12, 2),
  p_tax_refund NUMERIC(12, 2) DEFAULT 0,
  p_shipping_refund NUMERIC(12, 2) DEFAULT 0,
  p_returned_qty INTEGER DEFAULT 0,
  p_inventory_id UUID DEFAULT NULL,
  p_idempotency_key VARCHAR DEFAULT NULL,
  p_refund_reference VARCHAR DEFAULT NULL,
  p_created_by_user_id UUID DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_item public.order_items%ROWTYPE;
  v_product public.products%ROWTYPE;
  v_cogs_rev NUMERIC(12, 2);
  v_new_refunded NUMERIC(12, 2);
BEGIN
  IF p_merchandise_refund < 0 OR p_tax_refund < 0 OR p_shipping_refund < 0 OR p_returned_qty < 0 THEN
    RAISE EXCEPTION 'Refund amounts and returned quantity must be non-negative'
      USING ERRCODE = 'check_violation';
  END IF;

  IF p_idempotency_key IS NULL OR length(trim(p_idempotency_key)) = 0 THEN
    RAISE EXCEPTION 'idempotency_key is required for refund processing'
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE business_id = p_business_id AND id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found', p_order_id USING ERRCODE = 'no_data_found';
  END IF;

  SELECT * INTO v_item
  FROM public.order_items
  WHERE business_id = p_business_id AND order_id = p_order_id AND id = p_order_item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order item % not found on order %', p_order_item_id, p_order_id
      USING ERRCODE = 'no_data_found';
  END IF;

  SELECT * INTO v_product
  FROM public.products
  WHERE business_id = p_business_id AND id = v_item.product_id;

  v_cogs_rev := -p_returned_qty * v_item.unit_cost;

  INSERT INTO public.sales_records (
    business_id,
    order_id,
    order_item_id,
    product_id,
    category_id,
    customer_id,
    record_type,
    idempotency_key,
    refund_reference,
    quantity,
    unit_price_snapshot,
    unit_cost_snapshot,
    gross_revenue,
    cogs_amount,
    gross_profit,
    recorded_at
  ) VALUES (
    p_business_id,
    p_order_id,
    p_order_item_id,
    v_item.product_id,
    v_product.category_id,
    v_order.customer_id,
    'refund',
    p_idempotency_key,
    p_refund_reference,
    -p_returned_qty,
    v_item.unit_price,
    v_item.unit_cost,
    -p_merchandise_refund,
    v_cogs_rev,
    (-p_merchandise_refund) - v_cogs_rev,
    now()
  );

  IF p_returned_qty > 0 THEN
    IF p_inventory_id IS NULL THEN
      RAISE EXCEPTION 'p_inventory_id is required when p_returned_qty > 0'
        USING ERRCODE = 'check_violation';
    END IF;

    PERFORM public.apply_inventory_movement(
      p_business_id,
      p_inventory_id,
      'return',
      p_returned_qty,
      0,
      'return:' || p_idempotency_key,
      'return',
      p_order_id,
      'Physical return accepted for order ' || v_order.order_number,
      p_created_by_user_id
    );
  END IF;

  v_new_refunded := v_order.refunded_amount + p_merchandise_refund + p_tax_refund + p_shipping_refund;

  UPDATE public.orders
  SET
    refunded_amount = v_new_refunded,
    refunded_tax_amount = refunded_tax_amount + p_tax_refund,
    refunded_shipping_amount = refunded_shipping_amount + p_shipping_refund,
    status = CASE
      WHEN v_new_refunded = total_amount THEN 'Refunded'
      ELSE 'Partially Refunded'
    END
  WHERE business_id = p_business_id AND id = p_order_id
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

-- 5. Order subtotal & item reconciliation verifier.
CREATE OR REPLACE FUNCTION public.verify_order_financial_reconciliation(
  p_business_id UUID,
  p_order_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_items_subtotal NUMERIC(12, 2);
  v_items_discount NUMERIC(12, 2);
  v_merch_refunds NUMERIC(12, 2);
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE business_id = p_business_id AND id = p_order_id;

  SELECT
    COALESCE(SUM(line_total), 0),
    COALESCE(SUM(discount_allocated), 0)
  INTO v_items_subtotal, v_items_discount
  FROM public.order_items
  WHERE business_id = p_business_id AND order_id = p_order_id;

  SELECT COALESCE(SUM(ABS(gross_revenue)), 0)
  INTO v_merch_refunds
  FROM public.sales_records
  WHERE business_id = p_business_id AND order_id = p_order_id AND record_type = 'refund';

  RETURN v_order.subtotal_amount = v_items_subtotal
    AND v_order.discount_amount = v_items_discount
    AND v_order.refunded_amount = (v_merch_refunds + v_order.refunded_tax_amount + v_order.refunded_shipping_amount);
END;
$$;
