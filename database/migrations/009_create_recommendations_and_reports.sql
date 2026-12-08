-- 009_create_recommendations_and_reports.sql
-- Agent-generated recommendations, M:N agent attribution, and report snapshots.

CREATE TABLE public.recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  recommendation_code VARCHAR(32) NOT NULL,
  query_id UUID NULL,
  title VARCHAR(200) NOT NULL,
  category VARCHAR(80) NOT NULL,
  priority VARCHAR(16) NOT NULL CHECK (priority IN ('High', 'Medium', 'Low')),
  status VARCHAR(24) NOT NULL DEFAULT 'Pending Review' CHECK (
    status IN ('Pending Review', 'In Progress', 'Implemented', 'Dismissed')
  ),
  problem_identified TEXT NOT NULL,
  supporting_data JSONB NOT NULL DEFAULT '[]'::jsonb,
  suggested_action TEXT NOT NULL,
  expected_impact TEXT NOT NULL,
  confidence_score INTEGER NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 100),
  uncertainty_note TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_recommendations_business_id UNIQUE (business_id, id),
  CONSTRAINT uq_recommendations_business_code UNIQUE (business_id, recommendation_code),
  CONSTRAINT fk_recommendations_query
    FOREIGN KEY (business_id, query_id)
    REFERENCES public.agent_queries(business_id, id)
    ON DELETE SET NULL (query_id)
);

CREATE TRIGGER trg_recommendations_updated_at
  BEFORE UPDATE ON public.recommendations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.recommendation_agents (
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  recommendation_id UUID NOT NULL,
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (recommendation_id, agent_id),
  CONSTRAINT fk_rec_agents_recommendation
    FOREIGN KEY (business_id, recommendation_id)
    REFERENCES public.recommendations(business_id, id)
    ON DELETE CASCADE
);

CREATE TABLE public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  report_code VARCHAR(32) NOT NULL,
  title VARCHAR(200) NOT NULL,
  category VARCHAR(24) NOT NULL CHECK (category IN ('Sales', 'Inventory', 'Financial', 'Customer')),
  period_label VARCHAR(80) NOT NULL,
  generated_by_agent_id UUID NULL REFERENCES public.agents(id) ON DELETE SET NULL,
  summary TEXT NOT NULL,
  metrics_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_reports_business_id UNIQUE (business_id, id),
  CONSTRAINT uq_reports_business_code UNIQUE (business_id, report_code)
);
