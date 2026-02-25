-- Clinic SaaS Skeleton — Service Webhook -> GitHub Issue Tracking
-- Unified tracking for service events (Stripe, Resend, Twilio, Daily) synced to GitHub Issues

-- Enum types (use DO block since CREATE TYPE has no IF NOT EXISTS)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'webhook_source') THEN
    CREATE TYPE webhook_source AS ENUM ('stripe', 'resend', 'twilio', 'daily');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'github_issue_priority') THEN
    CREATE TYPE github_issue_priority AS ENUM ('P0', 'P1', 'P2');
  END IF;
END $$;

-- ============================================
-- SERVICE GITHUB ISSUES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS service_github_issues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source webhook_source NOT NULL,
  source_event_type TEXT NOT NULL,
  source_event_id TEXT NOT NULL,
  source_metadata JSONB DEFAULT '{}',
  github_issue_number INTEGER NOT NULL,
  github_issue_url TEXT NOT NULL,
  github_project_item_id TEXT,
  priority github_issue_priority NOT NULL DEFAULT 'P1',
  title TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  resolved_by TEXT CHECK (resolved_by IS NULL OR resolved_by IN ('service', 'github')),
  CONSTRAINT uq_service_event UNIQUE (source, source_event_id)
);

-- Indexes
CREATE INDEX idx_service_github_source ON service_github_issues(source);
CREATE INDEX idx_service_github_issue_number ON service_github_issues(github_issue_number);
CREATE INDEX idx_service_github_unresolved ON service_github_issues(resolved_at) WHERE resolved_at IS NULL;
CREATE INDEX idx_service_github_created ON service_github_issues(created_at DESC);

-- RLS
ALTER TABLE service_github_issues ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access" ON service_github_issues
  FOR ALL USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Admin read access" ON service_github_issues
  FOR SELECT USING (
    (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
  );

-- ============================================
-- RPC: get_webhook_issue_stats() (admin dashboard)
-- ============================================
CREATE OR REPLACE FUNCTION get_webhook_issue_stats(p_days INTEGER DEFAULT 30)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSON;
  v_since TIMESTAMPTZ;
BEGIN
  IF (auth.jwt() -> 'app_metadata' ->> 'role')::text != 'admin' THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  v_since := NOW() - (p_days || ' days')::INTERVAL;

  SELECT json_build_object(
    'open_count', (
      SELECT COUNT(*) FROM service_github_issues WHERE resolved_at IS NULL
    ),
    'p0_count', (
      SELECT COUNT(*) FROM service_github_issues WHERE priority = 'P0' AND resolved_at IS NULL
    ),
    'resolved_today', (
      SELECT COUNT(*) FROM service_github_issues WHERE resolved_at::date = CURRENT_DATE
    ),
    'total_period', (
      SELECT COUNT(*) FROM service_github_issues WHERE created_at >= v_since
    ),
    'by_source', json_build_object(
      'stripe', json_build_object(
        'total', (SELECT COUNT(*) FROM service_github_issues WHERE source = 'stripe' AND created_at >= v_since),
        'open', (SELECT COUNT(*) FROM service_github_issues WHERE source = 'stripe' AND resolved_at IS NULL)
      ),
      'resend', json_build_object(
        'total', (SELECT COUNT(*) FROM service_github_issues WHERE source = 'resend' AND created_at >= v_since),
        'open', (SELECT COUNT(*) FROM service_github_issues WHERE source = 'resend' AND resolved_at IS NULL)
      ),
      'twilio', json_build_object(
        'total', (SELECT COUNT(*) FROM service_github_issues WHERE source = 'twilio' AND created_at >= v_since),
        'open', (SELECT COUNT(*) FROM service_github_issues WHERE source = 'twilio' AND resolved_at IS NULL)
      ),
      'daily', json_build_object(
        'total', (SELECT COUNT(*) FROM service_github_issues WHERE source = 'daily' AND created_at >= v_since),
        'open', (SELECT COUNT(*) FROM service_github_issues WHERE source = 'daily' AND resolved_at IS NULL)
      )
    )
  ) INTO v_result;

  RETURN v_result;
END;
$$;

COMMENT ON TABLE service_github_issues IS 'Maps service events (Stripe, Resend, etc.) to GitHub issues for unified tracking';
