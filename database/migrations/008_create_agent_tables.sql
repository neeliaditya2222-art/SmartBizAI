-- 008_create_agent_tables.sql
-- Global 6-agent registry, queries, tasks, execution logs, and human-in-the-loop approval requests.

CREATE TABLE public.agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_key VARCHAR(48) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL UNIQUE,
  role VARCHAR(120) NOT NULL,
  responsibility TEXT NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'Idle' CHECK (
    status IN ('Active', 'Analyzing', 'Monitoring', 'Idle', 'Offline')
  ),
  accent_color CHAR(7) NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_agents_updated_at
  BEFORE UPDATE ON public.agents
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.agent_queries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID NULL,
  prompt_text TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'queued' CHECK (
    status IN ('queued', 'running', 'awaiting_approval', 'completed', 'failed')
  ),
  final_response TEXT NULL,
  error_message TEXT NULL,
  started_at TIMESTAMPTZ NULL,
  completed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_agent_queries_business_id UNIQUE (business_id, id),
  CONSTRAINT fk_agent_queries_user
    FOREIGN KEY (business_id, user_id)
    REFERENCES public.users(business_id, id)
    ON DELETE SET NULL (user_id)
);

CREATE TABLE public.agent_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  query_id UUID NOT NULL,
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE RESTRICT,
  parent_task_id UUID NULL,
  task_title VARCHAR(200) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'running', 'completed', 'failed')
  ),
  input_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  output_payload JSONB NULL,
  latency_ms INTEGER NULL CHECK (latency_ms >= 0),
  error_message TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ NULL,
  CONSTRAINT uq_agent_tasks_business_id UNIQUE (business_id, id),
  CONSTRAINT fk_agent_tasks_query
    FOREIGN KEY (business_id, query_id)
    REFERENCES public.agent_queries(business_id, id)
    ON DELETE CASCADE,
  CONSTRAINT fk_agent_tasks_parent
    FOREIGN KEY (business_id, parent_task_id)
    REFERENCES public.agent_tasks(business_id, id)
    ON DELETE SET NULL (parent_task_id)
);

CREATE TABLE public.agent_execution_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  task_id UUID NOT NULL,
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE RESTRICT,
  log_type VARCHAR(24) NOT NULL CHECK (
    log_type IN ('planning_summary', 'tool_call', 'tool_observation', 'handoff', 'error')
  ),
  tool_name VARCHAR(100) NULL,
  tool_input JSONB NULL,
  tool_output JSONB NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_agent_execution_logs_task
    FOREIGN KEY (business_id, task_id)
    REFERENCES public.agent_tasks(business_id, id)
    ON DELETE CASCADE
);

CREATE TABLE public.agent_approval_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  query_id UUID NOT NULL,
  task_id UUID NOT NULL,
  requested_by_agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE RESTRICT,
  action_type VARCHAR(64) NOT NULL,
  action_summary TEXT NOT NULL,
  proposed_payload JSONB NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'approved', 'rejected', 'expired')
  ),
  reviewed_by_user_id UUID NULL,
  reviewed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_approval_human_review_required CHECK (
    (status IN ('approved', 'rejected') AND reviewed_by_user_id IS NOT NULL AND reviewed_at IS NOT NULL)
    OR (status IN ('pending', 'expired'))
  ),
  CONSTRAINT fk_agent_approvals_query
    FOREIGN KEY (business_id, query_id)
    REFERENCES public.agent_queries(business_id, id)
    ON DELETE CASCADE,
  CONSTRAINT fk_agent_approvals_task
    FOREIGN KEY (business_id, task_id)
    REFERENCES public.agent_tasks(business_id, id)
    ON DELETE CASCADE,
  CONSTRAINT fk_agent_approvals_reviewer
    FOREIGN KEY (business_id, reviewed_by_user_id)
    REFERENCES public.users(business_id, id)
    ON DELETE RESTRICT
);
