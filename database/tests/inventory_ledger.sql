-- inventory_ledger.sql
-- Verifies dual-bucket inventory operations, idempotency, negative stock rejection, and ledger reconciliation.

BEGIN;

DO $$
DECLARE
  v_biz UUID := gen_random_uuid();
  v_cat UUID := gen_random_uuid();
  v_prod UUID := gen_random_uuid();
  v_wh UUID := gen_random_uuid();
  v_inv UUID := gen_random_uuid();
  v_inv_row public.inventory%ROWTYPE;
  v_sum_avail INTEGER;
  v_sum_res INTEGER;
  v_caught BOOLEAN := false;
BEGIN
  INSERT INTO public.businesses (id, name) VALUES (v_biz, 'Test Store');
  INSERT INTO public.categories (id, business_id, name, slug) VALUES (v_cat, v_biz, 'Audio', 'audio');
  INSERT INTO public.products (id, business_id, category_id, product_code, sku, name, unit_price, unit_cost)
    VALUES (v_prod, v_biz, v_cat, 'PRD-1001', 'SKU-1', 'Headphones', 100.00, 50.00);
  INSERT INTO public.warehouses (id, business_id, warehouse_code, name) VALUES (v_wh, v_biz, 'WH-1', 'Main');
  INSERT INTO public.inventory (id, business_id, product_id, warehouse_id, quantity_available, quantity_reserved)
    VALUES (v_inv, v_biz, v_prod, v_wh, 0, 0);

  -- 1. Opening balance (+20 available)
  PERFORM public.apply_inventory_movement(v_biz, v_inv, 'opening_balance', 20, 0, 'open-1');
  -- 2. Inbound (+10 available -> 30)
  PERFORM public.apply_inventory_movement(v_biz, v_inv, 'inbound', 10, 0, 'in-1');
  -- 3. Reservation (-5 available, +5 reserved -> 25 avail, 5 res)
  PERFORM public.apply_inventory_movement(v_biz, v_inv, 'reservation', -5, 5, 'res-1');
  -- 4. Release (+2 available, -2 reserved -> 27 avail, 3 res)
  PERFORM public.apply_inventory_movement(v_biz, v_inv, 'release', 2, -2, 'rel-1');
  -- 5. Sale from reserved (0 available, -3 reserved -> 27 avail, 0 res)
  PERFORM public.apply_inventory_movement(v_biz, v_inv, 'sale', 0, -3, 'sale-1');

  -- 6. Duplicate idempotency key must fail
  BEGIN
    PERFORM public.apply_inventory_movement(v_biz, v_inv, 'inbound', 5, 0, 'in-1');
  EXCEPTION WHEN unique_violation THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'Duplicate idempotency_key was not rejected'; END IF;

  -- 7. Negative stock must fail
  v_caught := false;
  BEGIN
    PERFORM public.apply_inventory_movement(v_biz, v_inv, 'adjustment', -100, 0, 'adj-neg');
  EXCEPTION WHEN check_violation THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'Negative inventory balance was not rejected'; END IF;

  -- 8. Verify ledger invariant: SUM(available_delta) = quantity_available, SUM(reserved_delta) = quantity_reserved
  SELECT * INTO v_inv_row FROM public.inventory WHERE id = v_inv;
  SELECT COALESCE(SUM(available_delta), 0), COALESCE(SUM(reserved_delta), 0)
    INTO v_sum_avail, v_sum_res
  FROM public.inventory_movements
  WHERE inventory_id = v_inv;

  IF v_sum_avail <> v_inv_row.quantity_available OR v_sum_res <> v_inv_row.quantity_reserved THEN
    RAISE EXCEPTION 'Ledger mismatch: sum_avail=%, inv_avail=%, sum_res=%, inv_res=%',
      v_sum_avail, v_inv_row.quantity_available, v_sum_res, v_inv_row.quantity_reserved;
  END IF;
END;
$$;

ROLLBACK;
