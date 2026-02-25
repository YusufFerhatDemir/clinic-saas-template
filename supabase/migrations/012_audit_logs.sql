-- Clinic SaaS Skeleton — Audit Logs with Timestamp Noise Suppression
-- Tracks all data changes for compliance (HIPAA/GDPR)
-- Key feature: Skips logging when only updated_at/last_login_at changed (noise suppression)

-- ============================================
-- AUDIT LOGS TABLE
-- ============================================
CREATE TABLE public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    table_name TEXT NOT NULL,
    record_id UUID,
    old_data JSONB,
    new_data JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Composite index for common query pattern (user + time range)
CREATE INDEX idx_audit_user_created ON public.audit_logs(user_id, created_at DESC);
CREATE INDEX idx_audit_created ON public.audit_logs(created_at DESC);

-- Enable RLS
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Only admins can view audit logs (immutable — no UPDATE/DELETE policies)
CREATE POLICY "audit_logs_select_admin" ON public.audit_logs
    FOR SELECT USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- ============================================
-- AUDIT TRIGGER FUNCTION (with noise suppression)
-- ============================================
-- Skips logging UPDATE rows where only timestamp columns changed.
-- This prevents millions of noise rows from login/session updates.
CREATE OR REPLACE FUNCTION audit_trigger_function()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_action TEXT;
    v_old_clean JSONB;
    v_new_clean JSONB;
BEGIN
    -- Normalize action to dotted notation: table_name.operation
    CASE TG_OP
        WHEN 'INSERT' THEN v_action := TG_TABLE_NAME || '.created';
        WHEN 'UPDATE' THEN v_action := TG_TABLE_NAME || '.updated';
        WHEN 'DELETE' THEN v_action := TG_TABLE_NAME || '.deleted';
        ELSE v_action := TG_TABLE_NAME || '.' || lower(TG_OP);
    END CASE;

    IF TG_OP = 'DELETE' THEN
        INSERT INTO public.audit_logs (
            user_id, action, table_name, record_id, old_data, new_data
        ) VALUES (
            auth.uid(), v_action, TG_TABLE_NAME, OLD.id, to_jsonb(OLD), NULL
        );
        RETURN OLD;

    ELSIF TG_OP = 'UPDATE' THEN
        -- Skip audit if only timestamp columns changed (noise suppression)
        v_old_clean := to_jsonb(OLD) - 'updated_at' - 'last_login_at';
        v_new_clean := to_jsonb(NEW) - 'updated_at' - 'last_login_at';

        IF v_old_clean = v_new_clean THEN
            RETURN NEW;
        END IF;

        INSERT INTO public.audit_logs (
            user_id, action, table_name, record_id, old_data, new_data
        ) VALUES (
            auth.uid(), v_action, TG_TABLE_NAME, NEW.id, to_jsonb(OLD), to_jsonb(NEW)
        );
        RETURN NEW;

    ELSIF TG_OP = 'INSERT' THEN
        INSERT INTO public.audit_logs (
            user_id, action, table_name, record_id, old_data, new_data
        ) VALUES (
            auth.uid(), v_action, TG_TABLE_NAME, NEW.id, NULL, to_jsonb(NEW)
        );
        RETURN NEW;
    END IF;
    RETURN NULL;
END;
$$;

-- Apply audit triggers to sensitive tables
CREATE TRIGGER audit_users AFTER INSERT OR UPDATE OR DELETE ON public.users
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();

CREATE TRIGGER audit_prescriptions AFTER INSERT OR UPDATE OR DELETE ON public.prescriptions
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();

CREATE TRIGGER audit_documents AFTER INSERT OR UPDATE OR DELETE ON public.documents
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();

-- ============================================
-- CLEANUP FUNCTION (admin-only, configurable retention)
-- ============================================
CREATE OR REPLACE FUNCTION cleanup_old_audit_logs(
  p_retention_days INT DEFAULT 365
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted INT;
BEGIN
  IF NOT is_admin() THEN
    RAISE EXCEPTION 'Access denied: admin role required';
  END IF;

  DELETE FROM public.audit_logs
  WHERE created_at < NOW() - (p_retention_days || ' days')::INTERVAL;

  GET DIAGNOSTICS v_deleted = ROW_COUNT;

  -- Log the cleanup itself
  INSERT INTO public.audit_logs (user_id, action, table_name, new_data)
  VALUES (
    auth.uid(),
    'audit_logs.cleanup',
    'audit_logs',
    jsonb_build_object(
      'retention_days', p_retention_days,
      'rows_deleted', v_deleted,
      'cleaned_at', NOW()
    )
  );

  RETURN v_deleted;
END;
$$;

GRANT EXECUTE ON FUNCTION cleanup_old_audit_logs(INT) TO authenticated;
