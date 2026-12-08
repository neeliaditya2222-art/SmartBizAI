-- 001_create_extensions.sql
-- Enables required PostgreSQL extensions and defines the shared updated_at trigger function.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared trigger function to automatically maintain updated_at timestamps.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
