-- approval_workflow.sql
-- Verifies pending approval creation, human approve/reject, and rejection of agent self-approval.

BEGIN;

DO $$
DECLARE
  v_biz UUID := gen_random_uuid();
  v_user UUID := gen_random_uuid();
  v_agent UUID := gen_random_uuid();
  v_query UUID := gen_random_uuid();
  v_task UUID := gen_random_uuid();
  v_approval UUID := gen_random_uuid();
  v_status VARCHAR(24);
  v_caught BOOLEAN := false;
BEGIN
  INSERT INTO public.businesses (id, name) VALUES (v_biz, 'Approval Biz');
  INSERT INTO public.users (id, business_id, full_name, email, role)
    VALUES (v_user, v_biz, 'Alex Owner', 'alex@approval.test', 'owner');
  INSERT INTO public.agents (id, agent_key, name, role, responsibility, description)
    VALUES (v_agent, 'agent-inventory-test', 'Inventory Agent', 'Monitor', 'Audit stock', 'Desc');
  INSERT INTO public.agent_queries (id, business_id, user_id, prompt_text, status)
    VALUES (v_query, v_biz, v_user, 'Restock USB-C hubs', 'awaiting_approval');
  INSERT INTO public.agent_tasks (id, business_id, query_id, agent_id, task_title, status)
    VALUES (v_task, v_biz, v_query, v_agent, 'Propose PO for PRD-1006', 'completed');

  -- 1. Create pending approval request
  INSERT INTO public.agent_approval_requests (
    id, business_id, query_id, task_id, requested_by_agent_id,
    action_type, action_summary, proposed_payload, status
  ) VALUES (
    v_approval, v_biz, v_query, v_task, v_agent,
    'create_purchase_order', 'Order 80 units of PRD-1006', '{"sku":"ACC-HUB-06","qty":80}'::jsonb, 'pending'
  );

  -- 2. Approval without human reviewer (agent self-approval attempt) must fail CHECK constraint
  BEGIN
    UPDATE public.agent_approval_requests
    SET status = 'approved'
    WHERE id = v_approval;
  EXCEPTION WHEN check_violation THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'Approval without human reviewer was not rejected'; END IF;

  -- 3. Valid human approval succeeds
  UPDATE public.agent_approval_requests
  SET status = 'approved', reviewed_by_user_id = v_user, reviewed_at = now()
  WHERE id = v_approval;

  SELECT status INTO v_status FROM public.agent_approval_requests WHERE id = v_approval;
  IF v_status <> 'approved' THEN
    RAISE EXCEPTION 'Expected approved status, got %', v_status;
  END IF;
END;
$$;

ROLLBACK;
