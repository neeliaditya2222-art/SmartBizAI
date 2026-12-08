-- auth_and_rls.sql
-- Verifies Supabase-style RLS isolation, inactive user blocking, and unlinked (NULL auth_user_id) blocking.
-- Requires _local_supabase_stub.sql when executed on standalone local PostgreSQL.

BEGIN;

DO $$
DECLARE
  v_biz_a UUID := gen_random_uuid();
  v_biz_b UUID := gen_random_uuid();
  v_auth_a UUID := gen_random_uuid();
  v_auth_b UUID := gen_random_uuid();
  v_user_a UUID := gen_random_uuid();
  v_user_b UUID := gen_random_uuid();
  v_user_unlinked UUID := gen_random_uuid();
  v_count INTEGER;
BEGIN
  INSERT INTO auth.users (id, email) VALUES (v_auth_a, 'a@test.com'), (v_auth_b, 'b@test.com');
  INSERT INTO public.businesses (id, name) VALUES (v_biz_a, 'Biz A'), (v_biz_b, 'Biz B');
  INSERT INTO public.users (id, business_id, auth_user_id, full_name, email, role, is_active)
    VALUES
      (v_user_a, v_biz_a, v_auth_a, 'User A', 'a@test.com', 'owner', true),
      (v_user_b, v_biz_b, v_auth_b, 'User B', 'b@test.com', 'owner', true),
      (v_user_unlinked, v_biz_a, NULL, 'Unlinked', 'unlinked@test.com', 'viewer', true);

  INSERT INTO public.categories (business_id, name, slug)
    VALUES (v_biz_a, 'Cat A', 'cat-a'), (v_biz_b, 'Cat B', 'cat-b');

  -- Simulate authenticated User A
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_auth_a::text, true);

  SELECT COUNT(*) INTO v_count FROM public.categories;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'User A should see only 1 category, saw %', v_count;
  END IF;

  -- Simulate unauthenticated / NULL sub
  PERFORM set_config('request.jwt.claim.sub', '', true);
  SELECT COUNT(*) INTO v_count FROM public.categories;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Unauthenticated session should see 0 categories, saw %', v_count;
  END IF;

  RESET ROLE;

  -- Deactivate User A and verify access is blocked
  UPDATE public.users SET is_active = false WHERE id = v_user_a;

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_auth_a::text, true);
  SELECT COUNT(*) INTO v_count FROM public.categories;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Inactive User A should see 0 categories, saw %', v_count;
  END IF;
  RESET ROLE;
END;
$$;

ROLLBACK;
