-- 006_create_sales_records.sql
-- Analytical sales & refund fact table with composite referential integrity and idempotency.

CREATE TABLE public.sales_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  order_id UUID NOT NULL,
  order_item_id UUID NOT NULL,
  product_id UUID NOT NULL,
  category_id UUID NOT NULL,
  customer_id UUID NOT NULL,
  record_type VARCHAR(16) NOT NULL DEFAULT 'sale' CHECK (record_type IN ('sale', 'refund')),
  idempotency_key VARCHAR(128) NOT NULL,
  refund_reference VARCHAR(64) NULL,
  quantity INTEGER NOT NULL,
  unit_price_snapshot NUMERIC(12, 2) NOT NULL CHECK (unit_price_snapshot >= 0),
  unit_cost_snapshot NUMERIC(12, 2) NOT NULL CHECK (unit_cost_snapshot >= 0),
  gross_revenue NUMERIC(12, 2) NOT NULL,
  cogs_amount NUMERIC(12, 2) NOT NULL,
  gross_profit NUMERIC(12, 2) NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_sales_records_idempotency UNIQUE (business_id, idempotency_key),
  CONSTRAINT chk_sales_records_signage CHECK (
    (record_type = 'sale' AND quantity > 0 AND gross_revenue >= 0)
    OR (record_type = 'refund' AND quantity <= 0 AND gross_revenue <= 0)
  ),
  CONSTRAINT fk_sales_records_order_customer
    FOREIGN KEY (business_id, customer_id, order_id)
    REFERENCES public.orders(business_id, customer_id, id)
    ON DELETE CASCADE,
  CONSTRAINT fk_sales_records_order_item
    FOREIGN KEY (business_id, order_id, product_id, order_item_id)
    REFERENCES public.order_items(business_id, order_id, product_id, id)
    ON DELETE CASCADE,
  CONSTRAINT fk_sales_records_product_category
    FOREIGN KEY (business_id, category_id, product_id)
    REFERENCES public.products(business_id, category_id, id)
    ON DELETE RESTRICT
);
