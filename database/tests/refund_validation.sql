-- refund_validation.sql
-- Verifies partial refunds, cumulative over-refund rejection, physical vs financial-only refunds, and idempotency.

BEGIN;

DO $$
DECLARE
  v_biz UUID := gen_random_uuid();
  v_cat UUID := gen_random_uuid();
  v_prod UUID := gen_random_uuid();
  v_wh UUID := gen_random_uuid();
  v_inv UUID := gen_random_uuid();
  v_cust UUID := gen_random_uuid();
  v_ord UUID := gen_random_uuid();
  v_item UUID := gen_random_uuid();
  v_avail_before INTEGER;
  v_avail_after INTEGER;
  v_caught BOOLEAN := false;
BEGIN
  INSERT INTO public.businesses (id, name) VALUES (v_biz, 'Refund Test Biz');
  INSERT INTO public.categories (id, business_id, name, slug) VALUES (v_cat, v_biz, 'Audio', 'audio');
  INSERT INTO public.products (id, business_id, category_id, product_code, sku, name, unit_price, unit_cost)
    VALUES (v_prod, v_biz, v_cat, 'PRD-1', 'SKU-1', 'Headphones', 100.00, 40.00);
  INSERT INTO public.warehouses (id, business_id, warehouse_code, name) VALUES (v_wh, v_biz, 'WH-1', 'Main');
  INSERT INTO public.inventory (id, business_id, product_id, warehouse_id, quantity_available, quantity_reserved)
    VALUES (v_inv, v_biz, v_prod, v_wh, 0, 0);
  PERFORM public.apply_inventory_movement(v_biz, v_inv, 'opening_balance', 10, 0, 'open-ref-1');

  INSERT INTO public.customers (id, business_id, customer_code, full_name, email)
    VALUES (v_cust, v_biz, 'CUST-1', 'Elena', 'elena@test.com');
  INSERT INTO public.orders (
    id, business_id, customer_id, order_number, status,
    subtotal_amount, discount_amount, shipping_amount, tax_amount, total_amount, ordered_at
  ) VALUES (
    v_ord, v_biz, v_cust, 'ORD-100', 'Delivered',
    200.00, 0, 10.00, 10.00, 220.00, now()
  );
  INSERT INTO public.order_items (
    id, business_id, order_id, product_id, quantity, unit_price, unit_cost, discount_allocated, line_total
  ) VALUES (
    v_item, v_biz, v_ord, v_prod, 2, 100.00, 40.00, 0, 200.00
  );
  INSERT INTO public.sales_records (
    business_id, order_id, order_item_id, product_id, category_id, customer_id,
    record_type, idempotency_key, quantity, unit_price_snapshot, unit_cost_snapshot,
    gross_revenue, cogs_amount, gross_profit, recorded_at
  ) VALUES (
    v_biz, v_ord, v_item, v_prod, v_cat, v_cust,
    'sale', 'sale:' || v_item::text, 2, 100.00, 40.00,
    200.00, 80.00, 120.00, now()
  );

  SELECT quantity_available INTO v_avail_before FROM public.inventory WHERE id = v_inv;

  -- 1. Financial-only partial refund ($50, 0 returned qty) must NOT modify inventory
  PERFORM public.process_item_refund(v_biz, v_ord, v_item, 50.00, 0, 0, 0, NULL, 'ref-fin-1', 'RF-1');
  SELECT quantity_available INTO v_avail_after FROM public.inventory WHERE id = v_inv;
  IF v_avail_after <> v_avail_before THEN
    RAISE EXCEPTION 'Financial-only refund modified inventory!';
  END IF;

  -- 2. Duplicate idempotency key must fail
  BEGIN
    PERFORM public.process_item_refund(v_biz, v_ord, v_item, 50.00, 0, 0, 0, NULL, 'ref-fin-1', 'RF-1');
  EXCEPTION WHEN unique_violation THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'Duplicate refund idempotency_key was not rejected'; END IF;

  -- 3. Cumulative over-refund ($160 after $50 = $210 > $200) must fail
  v_caught := false;
  BEGIN
    PERFORM public.process_item_refund(v_biz, v_ord, v_item, 160.00, 0, 0, 0, NULL, 'ref-over-1', 'RF-2');
  EXCEPTION WHEN check_violation THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'Cumulative over-refund was not rejected'; END IF;

  -- 4. Excess physical return quantity (3 > 2 sold) must fail
  v_caught := false;
  BEGIN
    PERFORM public.process_item_refund(v_biz, v_ord, v_item, 100.00, 0, 0, 3, v_inv, 'ref-qty-1', 'RF-3');
  EXCEPTION WHEN check_violation THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'Excess physical return quantity was not rejected'; END IF;

  -- 5. Valid physical return of 1 unit ($100) restores +1 inventory
  PERFORM public.process_item_refund(v_biz, v_ord, v_item, 100.00, 0, 0, 1, v_inv, 'ref-ret-1', 'RF-4');
  SELECT quantity_available INTO v_avail_after FROM public.inventory WHERE id = v_inv;
  IF v_avail_after <> v_avail_before + 1 THEN
    RAISE EXCEPTION 'Physical return did not restore inventory (+1 expected, got %)', v_avail_after;
  END IF;
END;
$$;

ROLLBACK;
