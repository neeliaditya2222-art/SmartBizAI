-- financial_reconciliation.sql
-- Verifies order total CHECK constraints, refund reconciliation, and atomic expense transactions.

BEGIN;

DO $$
DECLARE
  v_biz UUID := gen_random_uuid();
  v_cat UUID := gen_random_uuid();
  v_prod UUID := gen_random_uuid();
  v_cust UUID := gen_random_uuid();
  v_ord UUID := gen_random_uuid();
  v_item UUID := gen_random_uuid();
  v_exp_cat UUID := gen_random_uuid();
  v_exp_count INTEGER;
  v_caught BOOLEAN := false;
BEGIN
  INSERT INTO public.businesses (id, name) VALUES (v_biz, 'Finance Test Biz');
  INSERT INTO public.categories (id, business_id, name, slug) VALUES (v_cat, v_biz, 'Audio', 'audio');
  INSERT INTO public.products (id, business_id, category_id, product_code, sku, name, unit_price, unit_cost)
    VALUES (v_prod, v_biz, v_cat, 'PRD-1', 'SKU-1', 'Headphones', 100.00, 40.00);
  INSERT INTO public.customers (id, business_id, customer_code, full_name, email)
    VALUES (v_cust, v_biz, 'CUST-1', 'Marcus', 'marcus@test.com');

  -- 1. Invalid order total formula must fail CHECK constraint
  BEGIN
    INSERT INTO public.orders (
      business_id, customer_id, order_number, status,
      subtotal_amount, discount_amount, shipping_amount, tax_amount, total_amount, ordered_at
    ) VALUES (
      v_biz, v_cust, 'ORD-BAD', 'Pending',
      100.00, 10.00, 5.00, 5.00, 999.00, now()
    );
  EXCEPTION WHEN check_violation THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'Invalid order total formula was not rejected'; END IF;

  -- 2. Valid order + order_item + sales_record + refund reconciliation
  INSERT INTO public.orders (
    id, business_id, customer_id, order_number, status,
    subtotal_amount, discount_amount, shipping_amount, tax_amount, total_amount, ordered_at
  ) VALUES (
    v_ord, v_biz, v_cust, 'ORD-GOOD', 'Delivered',
    100.00, 10.00, 5.00, 8.00, 103.00, now()
  );
  INSERT INTO public.order_items (
    id, business_id, order_id, product_id, quantity, unit_price, unit_cost, discount_allocated, line_total
  ) VALUES (
    v_item, v_biz, v_ord, v_prod, 1, 100.00, 40.00, 10.00, 100.00
  );
  INSERT INTO public.sales_records (
    business_id, order_id, order_item_id, product_id, category_id, customer_id,
    record_type, idempotency_key, quantity, unit_price_snapshot, unit_cost_snapshot,
    gross_revenue, cogs_amount, gross_profit, recorded_at
  ) VALUES (
    v_biz, v_ord, v_item, v_prod, v_cat, v_cust,
    'sale', 'sale:' || v_item::text, 1, 100.00, 40.00,
    90.00, 40.00, 50.00, now()
  );

  PERFORM public.process_item_refund(v_biz, v_ord, v_item, 45.00, 4.00, 0, 0, NULL, 'fin-rec-1', 'RF-10');

  IF NOT public.verify_order_financial_reconciliation(v_biz, v_ord) THEN
    RAISE EXCEPTION 'Order financial reconciliation failed';
  END IF;

  -- 3. Individual transaction-level expenses retain separate records
  INSERT INTO public.expense_categories (id, business_id, name, expense_type)
    VALUES (v_exp_cat, v_biz, 'Marketing', 'marketing');
  INSERT INTO public.expenses (business_id, expense_category_id, description, amount, incurred_at)
    VALUES
      (v_biz, v_exp_cat, 'Meta Ads Jan 1', 250.00, '2026-01-01'),
      (v_biz, v_exp_cat, 'Google Ads Jan 2', 350.00, '2026-01-02');

  SELECT COUNT(*) INTO v_exp_count FROM public.expenses WHERE business_id = v_biz;
  IF v_exp_count <> 2 THEN
    RAISE EXCEPTION 'Expected 2 individual expense rows, found %', v_exp_count;
  END IF;
END;
$$;

ROLLBACK;
