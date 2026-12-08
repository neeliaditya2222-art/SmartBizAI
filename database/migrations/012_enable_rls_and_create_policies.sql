-- 012_enable_rls_and_create_policies.sql
-- Hardened Supabase Auth RLS helper and tenant isolation policies for all 20 business-scoped tables.

-- Resolves the active user's business_id from Supabase auth.uid() without triggering recursive RLS.
CREATE OR REPLACE FUNCTION public.get_current_business_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT u.business_id
  FROM public.users AS u
  WHERE auth.uid() IS NOT NULL
    AND u.auth_user_id = auth.uid()
    AND u.is_active = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_current_business_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_current_business_id() TO authenticated;

-- 1. Businesses: tenant can read its own business row
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
CREATE POLICY businesses_tenant_isolation ON public.businesses
  FOR ALL
  TO authenticated
  USING (id = public.get_current_business_id())
  WITH CHECK (id = public.get_current_business_id());

-- 2. Users: non-recursive self-lookup on auth_user_id + active check
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
CREATE POLICY users_self_access ON public.users
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL AND auth_user_id = auth.uid() AND is_active = true);

-- 3–20. Standard tenant isolation across all remaining business-scoped tables
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY categories_tenant_isolation ON public.categories
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY products_tenant_isolation ON public.products
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());

ALTER TABLE public.warehouses ENABLE ROW LEVEL SECURITY;
CREATE POLICY warehouses_tenant_isolation ON public.warehouses
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());

ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
CREATE POLICY inventory_tenant_isolation ON public.inventory
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());

ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY inventory_movements_tenant_isolation ON public.inventory_movements
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY customers_tenant_isolation ON public.customers
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY orders_tenant_isolation ON public.orders
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY order_items_tenant_isolation ON public.order_items
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());

ALTER TABLE public.sales_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY sales_records_tenant_isolation ON public.sales_records
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());

ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY expense_categories_tenant_isolation ON public.expense_categories
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());

ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY expenses_tenant_isolation ON public.expenses
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());

ALTER TABLE public.agent_queries ENABLE ROW LEVEL SECURITY;
CREATE POLICY agent_queries_tenant_isolation ON public.agent_queries
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());

ALTER TABLE public.agent_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY agent_tasks_tenant_isolation ON public.agent_tasks
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());

ALTER TABLE public.agent_execution_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY agent_execution_logs_tenant_isolation ON public.agent_execution_logs
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());

ALTER TABLE public.agent_approval_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY agent_approval_requests_tenant_isolation ON public.agent_approval_requests
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());

ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
CREATE POLICY recommendations_tenant_isolation ON public.recommendations
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());

ALTER TABLE public.recommendation_agents ENABLE ROW LEVEL SECURITY;
CREATE POLICY recommendation_agents_tenant_isolation ON public.recommendation_agents
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY reports_tenant_isolation ON public.reports
  FOR ALL TO authenticated
  USING (business_id = public.get_current_business_id())
  WITH CHECK (business_id = public.get_current_business_id());
