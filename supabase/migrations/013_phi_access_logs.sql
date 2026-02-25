-- Clinic SaaS Skeleton — PHI Access Logging (HIPAA Compliance)
-- Tracks who accessed Protected Health Information (PHI), when, and in what context
-- Required for HIPAA audit trail

-- ============================================
-- PHI ACCESS LOGS TABLE
-- ============================================
CREATE TABLE public.phi_access_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  accessor_id UUID NOT NULL REFERENCES auth.users(id),
  accessor_role TEXT NOT NULL,
  patient_id UUID NOT NULL REFERENCES auth.users(id),
  access_type TEXT NOT NULL,
  resource_table TEXT NOT NULL,
  resource_id TEXT,
  access_context TEXT,
  ip_address INET,
  user_agent TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Indexes for common query patterns
CREATE INDEX idx_phi_access_patient_date ON public.phi_access_logs (patient_id, created_at DESC);
CREATE INDEX idx_phi_access_accessor_date ON public.phi_access_logs (accessor_id, created_at DESC);
CREATE INDEX idx_phi_access_type ON public.phi_access_logs (access_type);
CREATE INDEX idx_phi_access_created ON public.phi_access_logs (created_at DESC);

-- RLS: admin-only SELECT, no direct INSERT (via RPC only)
ALTER TABLE public.phi_access_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "phi_access_logs_admin_select" ON public.phi_access_logs
  FOR SELECT USING (
    (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
  );

-- ============================================
-- RPC: log_phi_access()
-- Skips logging for patients accessing their own data
-- (HIPAA only requires tracking staff access)
-- ============================================
CREATE OR REPLACE FUNCTION public.log_phi_access(
  p_patient_id UUID,
  p_access_type TEXT,
  p_resource_table TEXT DEFAULT NULL,
  p_resource_id TEXT DEFAULT NULL,
  p_access_context TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_role TEXT;
  v_accessor_id UUID;
BEGIN
  v_accessor_id := auth.uid();
  v_role := auth.jwt() -> 'app_metadata' ->> 'role';

  -- Skip logging for patients (they access their own data)
  IF v_role = 'patient' THEN
    RETURN;
  END IF;

  INSERT INTO public.phi_access_logs (
    accessor_id, accessor_role, patient_id, access_type,
    resource_table, resource_id, access_context, user_agent, metadata
  ) VALUES (
    v_accessor_id, COALESCE(v_role, 'unknown'), p_patient_id, p_access_type,
    COALESCE(p_resource_table, ''), p_resource_id, p_access_context,
    p_user_agent, p_metadata
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.log_phi_access(UUID, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT) TO authenticated;

-- ============================================
-- RPC: get_phi_access_logs() (admin-only retrieval with filtering)
-- ============================================
CREATE OR REPLACE FUNCTION public.get_phi_access_logs(
  p_limit INT DEFAULT 50,
  p_offset INT DEFAULT 0,
  p_accessor_id UUID DEFAULT NULL,
  p_patient_id UUID DEFAULT NULL,
  p_access_type TEXT DEFAULT NULL,
  p_start_date TIMESTAMPTZ DEFAULT NULL,
  p_end_date TIMESTAMPTZ DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_result jsonb;
BEGIN
  IF (auth.jwt() -> 'app_metadata' ->> 'role')::text != 'admin' THEN
    RAISE EXCEPTION 'Access denied: admin role required';
  END IF;

  SELECT jsonb_agg(row_to_json(t)) INTO v_result
  FROM (
    SELECT
      pal.id,
      pal.accessor_id,
      pal.accessor_role,
      COALESCE(
        dp.first_name || ' ' || dp.last_name,
        pp_a.first_name || ' ' || pp_a.last_name,
        'Unknown'
      ) AS accessor_name,
      pal.patient_id,
      COALESCE(pp_p.first_name || ' ' || pp_p.last_name, 'Unknown') AS patient_name,
      pal.access_type,
      pal.resource_table,
      pal.resource_id,
      pal.access_context,
      pal.ip_address,
      pal.user_agent,
      pal.metadata,
      pal.created_at
    FROM public.phi_access_logs pal
    LEFT JOIN public.doctor_profiles dp ON dp.user_id = pal.accessor_id
    LEFT JOIN public.patient_profiles pp_a ON pp_a.user_id = pal.accessor_id
    LEFT JOIN public.patient_profiles pp_p ON pp_p.user_id = pal.patient_id
    WHERE
      (p_accessor_id IS NULL OR pal.accessor_id = p_accessor_id)
      AND (p_patient_id IS NULL OR pal.patient_id = p_patient_id)
      AND (p_access_type IS NULL OR pal.access_type = p_access_type)
      AND (p_start_date IS NULL OR pal.created_at >= p_start_date)
      AND (p_end_date IS NULL OR pal.created_at <= p_end_date)
    ORDER BY pal.created_at DESC
    LIMIT p_limit
    OFFSET p_offset
  ) t;

  RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_phi_access_logs(INT, INT, UUID, UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ) TO authenticated;

-- Feature flag seed (disabled by default)
INSERT INTO public.system_settings (key, value, description, category) VALUES
  ('feature.phi_access_logging', 'false', 'Enable PHI access logging for HIPAA compliance', 'features')
ON CONFLICT (key) DO NOTHING;
