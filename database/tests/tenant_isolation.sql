-- tenant_isolation.sql
-- Verifies all 21 tables exist and cross-business composite FKs are rejected by PostgreSQL.

BEGIN;

DO $$
DECLARE
  v_table_count INTEGER;
  v_biz_a UUID := gen_random_uuid();
  v_biz_b UUID := gen_random_uuid();
  v_cat_a UUID := gen_random_uuid();
  v_prod_a UUID := gen_random_uuid();
  v_cust_b UUID := gen_random_uuid();
  v_err_caught BOOLEAN := false;
BEGIN
  SELECT COUNT(*) INTO v_table_count
  FROM information_schema.tables
  WHERE table_schema = 'public'
    AND table_name IN (
      'businesses', 'users', 'categories', 'products', 'warehouses',
      'inventory', 'inventory_movements', 'customers', 'orders', 'order_items',
      'sales_records', 'expense_categories', 'expenses', 'agents',
      'agent_queries', 'agent_tasks', 'agent_execution_logs',
      'agent_approval_requests', 'recommendations', 'recommendation_agents', 'reports'
    );

  IF v_table_count <> 21 THEN
    RAISE EXCEPTION 'Expected 21 tables in public schema, found %', v_table_count;
  END IF;

  INSERT INTO public.businesses (id, name) VALUES (v_biz_a, 'Business A'), (v_biz_b, 'Business B');
  INSERT INTO public.categories (id, business_id, name, slug) VALUES (v_cat_a, v_biz_a, 'Audio', 'audio');
  INSERT INTO public.products (id, business_id, category_id, product_code, sku, name, unit_price, unit_cost)
    VALUES (v_prod_a, v_biz_a, v_cat_a, 'PRD-1001', 'AUD-01', 'Headphones', 100.00, 40.00);
  INSERT INTO public.customers (id, business_id, customer_code, full_name, email)
    VALUES (v_cust_b, v_biz_b, 'CUST-2001', 'Bob B', 'bob@b.test');

  -- Cross-tenant attempt: Business B order referencing Business A customer or vice versa must fail
  BEGIN
    INSERT INTO public.orders (
      business_id, customer_id, order_number, status,
      subtotal_amount, discount_amount, shipping_amount, tax_amount, total_amount, ordered_at
    ) VALUES (
      v_biz_a, v_cust_b, 'ORD-X1', 'Pending',
      100.00, 0, 0, 0, 100.00, now()
    );
  EXCEPTION WHEN foreign_key_violation THEN
    v_err_caught := true;
  END;

  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Cross-business FK violation was not prevented!';
  END IF;
END;
$$;

ROLLBACK;
