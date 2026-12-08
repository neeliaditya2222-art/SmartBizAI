-- 003_create_catalog_and_warehouses.sql
-- Product categories, catalog SKUs, and physical warehouse locations.

CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(100) NOT NULL,
  color_hex CHAR(7) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_categories_business_id UNIQUE (business_id, id),
  CONSTRAINT uq_categories_business_slug UNIQUE (business_id, slug)
);

CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  category_id UUID NOT NULL,
  product_code VARCHAR(32) NOT NULL,
  sku VARCHAR(64) NOT NULL,
  name VARCHAR(200) NOT NULL,
  unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
  unit_cost NUMERIC(12, 2) NOT NULL CHECK (unit_cost >= 0),
  supplier_name VARCHAR(160) NULL,
  rating NUMERIC(3, 2) NULL CHECK (rating >= 0 AND rating <= 5),
  image_url TEXT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_products_business_id UNIQUE (business_id, id),
  CONSTRAINT uq_products_business_category_id UNIQUE (business_id, category_id, id),
  CONSTRAINT uq_products_business_code UNIQUE (business_id, product_code),
  CONSTRAINT uq_products_business_sku UNIQUE (business_id, sku),
  CONSTRAINT fk_products_category
    FOREIGN KEY (business_id, category_id)
    REFERENCES public.categories(business_id, id)
    ON DELETE RESTRICT
);

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.warehouses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  warehouse_code VARCHAR(32) NOT NULL,
  name VARCHAR(120) NOT NULL,
  location VARCHAR(160) NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_warehouses_business_id UNIQUE (business_id, id),
  CONSTRAINT uq_warehouses_business_code UNIQUE (business_id, warehouse_code)
);
