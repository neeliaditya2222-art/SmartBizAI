-- 007_create_expense_tables.sql
-- Expense categories and atomic transaction-level operating expenses.

CREATE TABLE public.expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  expense_type VARCHAR(24) NOT NULL CHECK (
    expense_type IN ('cogs', 'marketing', 'fulfillment', 'operations', 'platform')
  ),
  color_hex CHAR(7) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_expense_categories_business_id UNIQUE (business_id, id),
  CONSTRAINT uq_expense_categories_business_name UNIQUE (business_id, name)
);

CREATE TABLE public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  expense_category_id UUID NOT NULL,
  description VARCHAR(255) NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  incurred_at DATE NOT NULL,
  vendor_name VARCHAR(160) NULL,
  reference_code VARCHAR(64) NULL,
  created_by_user_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_expenses_category
    FOREIGN KEY (business_id, expense_category_id)
    REFERENCES public.expense_categories(business_id, id)
    ON DELETE RESTRICT,
  CONSTRAINT fk_expenses_user
    FOREIGN KEY (business_id, created_by_user_id)
    REFERENCES public.users(business_id, id)
    ON DELETE RESTRICT
);

CREATE TRIGGER trg_expenses_updated_at
  BEFORE UPDATE ON public.expenses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
