-- Clinic SaaS Skeleton — GDPR/Data Protection Tables
-- Account deletion requests, data export requests, and retention policies

-- ============================================
-- ENUMS
-- ============================================
CREATE TYPE export_status AS ENUM ('pending', 'processing', 'completed', 'failed', 'expired');

-- ============================================
-- 1. DATA EXPORT REQUESTS TABLE
-- ============================================
CREATE TABLE public.data_export_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    status export_status DEFAULT 'pending',
    format TEXT DEFAULT 'json',
    include_tables TEXT[] DEFAULT '{users,patient_profiles,appointments,treatments,payments,messages,notifications,vital_signs,documents}',
    file_path TEXT,
    file_size_bytes BIGINT,
    download_url TEXT,
    download_expires_at TIMESTAMPTZ,
    processed_at TIMESTAMPTZ,
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_data_exports_user ON public.data_export_requests(user_id);
CREATE INDEX idx_data_exports_status ON public.data_export_requests(status);
CREATE INDEX idx_data_exports_pending ON public.data_export_requests(status, created_at)
    WHERE status = 'pending';

-- ============================================
-- 2. ACCOUNT DELETION REQUESTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS account_deletion_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending_confirmation'
    CHECK (status IN (
      'pending_confirmation', 'confirmed', 'grace_period',
      'processing', 'completed', 'cancelled', 'failed'
    )),
  reason TEXT,
  categories TEXT[] DEFAULT '{}',
  additional_details TEXT,
  confirmation_token UUID DEFAULT gen_random_uuid(),
  confirmed_at TIMESTAMPTZ,
  grace_period_ends_at TIMESTAMPTZ,
  processed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  error_message TEXT,
  ip_address INET,
  user_agent TEXT,
  user_email_hash TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_account_deletion_user ON account_deletion_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_account_deletion_status ON account_deletion_requests(status);
CREATE INDEX IF NOT EXISTS idx_account_deletion_token ON account_deletion_requests(confirmation_token);

-- ============================================
-- 3. DATA RETENTION POLICIES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.data_retention_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('healthcare', 'financial', 'communication', 'temporary', 'audit')),
  retention_days INTEGER NOT NULL DEFAULT 2555, -- ~7 years
  enabled BOOLEAN NOT NULL DEFAULT false,
  description TEXT,
  legal_basis TEXT,
  last_cleanup_at TIMESTAMPTZ,
  records_deleted_total BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- RLS
-- ============================================
ALTER TABLE public.data_export_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_retention_policies ENABLE ROW LEVEL SECURITY;

-- Data exports: users own, admins all
CREATE POLICY "data_exports_select_own" ON public.data_export_requests
    FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "data_exports_insert_own" ON public.data_export_requests
    FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "data_exports_all_admin" ON public.data_export_requests
    FOR ALL USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- Deletion requests: users own, admins all
CREATE POLICY "deletion_select_own" ON account_deletion_requests
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "deletion_insert_own" ON account_deletion_requests
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "deletion_update_own" ON account_deletion_requests
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "deletion_all_admin" ON account_deletion_requests
    FOR ALL USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

CREATE POLICY "deletion_service_role" ON account_deletion_requests
    FOR ALL USING (auth.role() = 'service_role');

-- Retention policies: admin only
CREATE POLICY "retention_policies_admin" ON public.data_retention_policies
    FOR ALL USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- ============================================
-- TRIGGERS
-- ============================================
CREATE TRIGGER update_data_export_requests_updated_at
    BEFORE UPDATE ON public.data_export_requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_deletion_requests_updated_at
    BEFORE UPDATE ON account_deletion_requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER audit_data_export_requests
    AFTER INSERT OR UPDATE OR DELETE ON public.data_export_requests
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();

CREATE TRIGGER audit_deletion_requests
    AFTER INSERT OR UPDATE OR DELETE ON account_deletion_requests
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();

-- ============================================
-- SEED DEFAULT RETENTION POLICIES
-- ============================================
INSERT INTO public.data_retention_policies (table_name, display_name, category, retention_days, enabled, description, legal_basis) VALUES
  ('vital_signs', 'Vital Signs', 'healthcare', 2555, false, 'Blood pressure, heart rate, temperature, glucose readings', 'Medical records retention (7 years)'),
  ('treatments', 'Treatments', 'healthcare', 2555, false, 'Patient treatment plans and records', 'Medical records retention (7 years)'),
  ('prescriptions', 'Prescriptions', 'healthcare', 3650, false, 'Medication prescriptions', 'Prescription retention (10 years)'),
  ('doctor_notes', 'Clinical Notes', 'healthcare', 2555, false, 'Doctor consultation and clinical notes', 'Medical records retention (7 years)'),
  ('payments', 'Payment Records', 'financial', 2555, false, 'Payment transactions and invoices', 'Financial records retention (7 years)'),
  ('appointments', 'Appointments', 'communication', 1825, false, 'Patient-doctor appointment history', 'GDPR Art. 6(1)(f) (5 years)'),
  ('messages', 'Messages', 'communication', 2555, false, 'Internal messages between patients and doctors', 'GDPR Art. 6(1)(f) (7 years)'),
  ('support_tickets', 'Support Tickets', 'communication', 1825, false, 'User support tickets', 'GDPR Art. 6(1)(f) (5 years)'),
  ('notifications', 'Notifications', 'temporary', 90, true, 'User notification history', 'GDPR Art. 5(1)(e) (storage limitation)'),
  ('data_export_requests', 'Data Export Files', 'temporary', 7, true, 'GDPR data export request files', 'GDPR Art. 20 (portability)')
ON CONFLICT (table_name) DO NOTHING;

-- ============================================
-- GDPR SYSTEM SETTINGS
-- ============================================
INSERT INTO system_settings (key, value, description) VALUES
  ('gdpr_grace_period_days', '14', 'Days before executing account deletion'),
  ('gdpr_export_rate_limit', '3', 'Max data export requests per day per user'),
  ('gdpr_deletion_rate_limit', '2', 'Max deletion requests per month per user')
ON CONFLICT (key) DO NOTHING;

-- ============================================
-- RPC: get_gdpr_request_history()
-- ============================================
CREATE OR REPLACE FUNCTION get_gdpr_request_history(p_user_id UUID)
RETURNS TABLE (
  id UUID,
  type TEXT,
  status TEXT,
  created_at TIMESTAMPTZ,
  details JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() != p_user_id AND NOT is_admin() THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  RETURN QUERY
  -- Data export requests
  SELECT
    der.id,
    'export'::TEXT AS type,
    der.status::TEXT,
    der.created_at,
    jsonb_build_object(
      'format', der.format,
      'include_tables', der.include_tables,
      'file_size_bytes', der.file_size_bytes,
      'download_url', der.download_url,
      'download_expires_at', der.download_expires_at,
      'processed_at', der.processed_at
    ) AS details
  FROM data_export_requests der
  WHERE der.user_id = p_user_id

  UNION ALL

  -- Account deletion requests
  SELECT
    adr.id,
    'deletion'::TEXT AS type,
    adr.status::TEXT,
    adr.created_at,
    jsonb_build_object(
      'reason', adr.reason,
      'categories', adr.categories,
      'confirmed_at', adr.confirmed_at,
      'grace_period_ends_at', adr.grace_period_ends_at,
      'processed_at', adr.processed_at,
      'cancelled_at', adr.cancelled_at,
      'error_message', adr.error_message
    ) AS details
  FROM account_deletion_requests adr
  WHERE adr.user_id = p_user_id

  ORDER BY created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION get_gdpr_request_history(UUID) TO authenticated;
