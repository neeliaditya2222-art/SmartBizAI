# SmartBiz AI — PostgreSQL Database Foundation

This directory contains the Phase 3C PostgreSQL schema migrations, ER diagrams, and automated SQL test suite implementing the frozen Phase 3B.4 architecture.

## Directory Layout

- `migrations/` (`001` through `012`) — Sequential DDL migrations for all 21 tables, indexes, triggers, transactional functions, and Supabase RLS policies.
- `tests/` — Automated SQL test suite (wrapped in `BEGIN ... ROLLBACK` transactions so tests leave no residue).
- `diagrams/` — Mermaid ER diagrams (`core-commerce.mmd`, `multi-agent-architecture.mmd`).

## Running Locally (Isolated PostgreSQL Test Database)

Because `002_create_businesses_and_users.sql` and `012_enable_rls_and_create_policies.sql` reference Supabase's `auth.users` and `auth.uid()`, when running against a **standalone local PostgreSQL 15+ instance** (not Supabase), run `tests/_local_supabase_stub.sql` first to create a test-only `auth` schema stub and `authenticated` role:

```bash
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f database/tests/_local_supabase_stub.sql
for f in database/migrations/*.sql; do
  psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"
done
```

Then run the test suite:

```bash
for f in database/tests/tenant_isolation.sql \
         database/tests/inventory_ledger.sql \
         database/tests/refund_validation.sql \
         database/tests/financial_reconciliation.sql \
         database/tests/approval_workflow.sql \
         database/tests/auth_and_rls.sql; do
  psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"
done
```

## Supabase Integration Notes

- Do **not** run `tests/_local_supabase_stub.sql` against a real Supabase project; Supabase already provides `auth.users`, `auth.uid()`, and the `authenticated` role.
- Live Supabase Auth JWT validation and end-to-end API RLS verification must be tested after connecting Supabase in Phase 3D.
