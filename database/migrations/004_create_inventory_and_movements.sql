-- 004_create_inventory_and_movements.sql
-- Dual-bucket inventory balances and immutable movement audit ledger.

CREATE TABLE public.inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  product_id UUID NOT NULL,
  warehouse_id UUID NOT NULL,
  quantity_available INTEGER NOT NULL DEFAULT 0 CHECK (quantity_available >= 0),
  quantity_reserved INTEGER NOT NULL DEFAULT 0 CHECK (quantity_reserved >= 0),
  reorder_level INTEGER NOT NULL DEFAULT 10 CHECK (reorder_level >= 0),
  reorder_quantity INTEGER NOT NULL DEFAULT 25 CHECK (reorder_quantity > 0),
  last_restocked_at TIMESTAMPTZ NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_inventory_business_id UNIQUE (business_id, id),
  CONSTRAINT uq_inventory_product_warehouse UNIQUE (business_id, product_id, warehouse_id),
  CONSTRAINT fk_inventory_product
    FOREIGN KEY (business_id, product_id)
    REFERENCES public.products(business_id, id)
    ON DELETE CASCADE,
  CONSTRAINT fk_inventory_warehouse
    FOREIGN KEY (business_id, warehouse_id)
    REFERENCES public.warehouses(business_id, id)
    ON DELETE CASCADE
);

CREATE TRIGGER trg_inventory_updated_at
  BEFORE UPDATE ON public.inventory
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  inventory_id UUID NOT NULL,
  movement_type VARCHAR(24) NOT NULL CHECK (
    movement_type IN ('opening_balance', 'inbound', 'sale', 'reservation', 'release', 'adjustment', 'return')
  ),
  idempotency_key VARCHAR(128) NULL,
  available_delta INTEGER NOT NULL,
  reserved_delta INTEGER NOT NULL,
  available_balance_after INTEGER NOT NULL CHECK (available_balance_after >= 0),
  reserved_balance_after INTEGER NOT NULL CHECK (reserved_balance_after >= 0),
  reference_type VARCHAR(32) NULL,
  reference_id UUID NULL,
  notes TEXT NULL,
  created_by_user_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_inventory_movements_non_zero
    CHECK (available_delta <> 0 OR reserved_delta <> 0 OR movement_type = 'opening_balance'),
  CONSTRAINT fk_inventory_movements_inventory
    FOREIGN KEY (business_id, inventory_id)
    REFERENCES public.inventory(business_id, id)
    ON DELETE RESTRICT,
  CONSTRAINT fk_inventory_movements_user
    FOREIGN KEY (business_id, created_by_user_id)
    REFERENCES public.users(business_id, id)
    ON DELETE RESTRICT
);
