-- 010_create_indexes.sql
-- Composite tenant/time-series indexes, partial unique indexes, and FK supporting indexes.

-- Idempotency & single-sale uniqueness
CREATE UNIQUE INDEX uq_inventory_movements_idempotency
  ON public.inventory_movements (business_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE UNIQUE INDEX uq_sales_records_single_sale
  ON public.sales_records (business_id, order_item_id)
  WHERE record_type = 'sale';

-- Tenant + time-series analytical indexes
CREATE INDEX idx_orders_biz_ordered_at
  ON public.orders (business_id, ordered_at DESC);

CREATE INDEX idx_sales_records_biz_recorded_at
  ON public.sales_records (business_id, recorded_at DESC);

CREATE INDEX idx_expenses_biz_incurred_at
  ON public.expenses (business_id, incurred_at DESC);

-- Catalog, inventory & low-stock monitoring
CREATE INDEX idx_products_biz_category
  ON public.products (business_id, category_id);

CREATE INDEX idx_inventory_low_stock
  ON public.inventory (business_id, product_id)
  WHERE quantity_available <= reorder_level;

CREATE INDEX idx_inventory_movements_ledger
  ON public.inventory_movements (business_id, inventory_id, created_at DESC);

-- Order items & customer segmentation
CREATE INDEX idx_order_items_order
  ON public.order_items (business_id, order_id);

CREATE INDEX idx_customers_biz_segment
  ON public.customers (business_id, segment);

CREATE INDEX idx_customers_biz_last_order
  ON public.customers (business_id, last_order_at DESC);

-- Multi-agent orchestration & human approval queues
CREATE INDEX idx_agent_queries_biz_created
  ON public.agent_queries (business_id, created_at DESC);

CREATE INDEX idx_agent_tasks_query_status
  ON public.agent_tasks (business_id, query_id, status);

CREATE INDEX idx_agent_logs_task_created
  ON public.agent_execution_logs (business_id, task_id, created_at ASC);

CREATE INDEX idx_agent_approvals_pending
  ON public.agent_approval_requests (business_id, created_at DESC)
  WHERE status = 'pending';
