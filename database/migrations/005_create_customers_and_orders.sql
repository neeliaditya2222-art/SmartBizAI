-- 005_create_customers_and_orders.sql
-- Customer profiles, transactional orders with financial checks, and order line items.

CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  customer_code VARCHAR(32) NOT NULL,
  full_name VARCHAR(160) NOT NULL,
  email VARCHAR(255) NOT NULL,
  location VARCHAR(120) NULL,
  segment VARCHAR(32) NOT NULL DEFAULT 'Growth Potential' CHECK (
    segment IN ('VIP Champions', 'Loyal Repeat', 'Growth Potential', 'At-Risk')
  ),
  preferred_category_id UUID NULL,
  first_order_at TIMESTAMPTZ NULL,
  last_order_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_customers_business_id UNIQUE (business_id, id),
  CONSTRAINT uq_customers_business_code UNIQUE (business_id, customer_code),
  CONSTRAINT uq_customers_business_email UNIQUE (business_id, email),
  CONSTRAINT fk_customers_preferred_category
    FOREIGN KEY (business_id, preferred_category_id)
    REFERENCES public.categories(business_id, id)
    ON DELETE SET NULL (preferred_category_id)
);

CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL,
  order_number VARCHAR(32) NOT NULL,
  status VARCHAR(24) NOT NULL CHECK (
    status IN ('Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Partially Refunded', 'Refunded')
  ),
  subtotal_amount NUMERIC(12, 2) NOT NULL CHECK (subtotal_amount >= 0),
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  shipping_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (shipping_amount >= 0),
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
  refunded_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (refunded_amount >= 0),
  refunded_tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (refunded_tax_amount >= 0),
  refunded_shipping_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (refunded_shipping_amount >= 0),
  ordered_at TIMESTAMPTZ NOT NULL,
  fulfilled_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_orders_business_id UNIQUE (business_id, id),
  CONSTRAINT uq_orders_business_customer_id UNIQUE (business_id, customer_id, id),
  CONSTRAINT uq_orders_business_number UNIQUE (business_id, order_number),
  CONSTRAINT chk_orders_discount_lte_subtotal CHECK (discount_amount <= subtotal_amount),
  CONSTRAINT chk_orders_total_formula CHECK (
    total_amount = subtotal_amount - discount_amount + shipping_amount + tax_amount
  ),
  CONSTRAINT chk_orders_refund_lte_total CHECK (refunded_amount <= total_amount),
  CONSTRAINT chk_orders_refund_tax_lte_tax CHECK (refunded_tax_amount <= tax_amount),
  CONSTRAINT chk_orders_refund_ship_lte_ship CHECK (refunded_shipping_amount <= shipping_amount),
  CONSTRAINT chk_orders_refund_parts_lte_refund CHECK (
    refunded_tax_amount + refunded_shipping_amount <= refunded_amount
  ),
  CONSTRAINT fk_orders_customer
    FOREIGN KEY (business_id, customer_id)
    REFERENCES public.customers(business_id, id)
    ON DELETE RESTRICT
);

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  order_id UUID NOT NULL,
  product_id UUID NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
  unit_cost NUMERIC(12, 2) NOT NULL CHECK (unit_cost >= 0),
  discount_allocated NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discount_allocated >= 0),
  line_total NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_order_items_business_id UNIQUE (business_id, id),
  CONSTRAINT uq_order_items_composite UNIQUE (business_id, order_id, product_id, id),
  CONSTRAINT chk_order_items_line_total CHECK (line_total = quantity * unit_price),
  CONSTRAINT chk_order_items_discount_lte_line CHECK (discount_allocated <= line_total),
  CONSTRAINT fk_order_items_order
    FOREIGN KEY (business_id, order_id)
    REFERENCES public.orders(business_id, id)
    ON DELETE CASCADE,
  CONSTRAINT fk_order_items_product
    FOREIGN KEY (business_id, product_id)
    REFERENCES public.products(business_id, id)
    ON DELETE RESTRICT
);
