-- Clinic SaaS Skeleton — System Settings (Key-Value Config Store)
-- Dynamic configuration table for feature flags, app settings, etc.

-- ============================================
-- SYSTEM SETTINGS TABLE
-- ============================================
CREATE TABLE public.system_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key TEXT NOT NULL UNIQUE,
    value JSONB NOT NULL,
    description TEXT,
    category TEXT DEFAULT 'general',
    is_sensitive BOOLEAN DEFAULT FALSE,
    updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_system_settings_key ON public.system_settings(key);
CREATE INDEX idx_system_settings_category ON public.system_settings(category);

-- Enable RLS
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Only admins can manage system settings
CREATE POLICY "system_settings_all_admin" ON public.system_settings
    FOR ALL USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- Authenticated users can read feature flags
CREATE POLICY "system_settings_select_feature_flags" ON public.system_settings
    FOR SELECT
    USING (category = 'features' AND auth.uid() IS NOT NULL);

-- Updated_at trigger
CREATE TRIGGER update_system_settings_updated_at
    BEFORE UPDATE ON public.system_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Audit trigger
CREATE TRIGGER audit_system_settings
    AFTER INSERT OR UPDATE OR DELETE ON public.system_settings
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();

-- ============================================
-- SEED DEFAULT SETTINGS
-- ============================================
-- {{CLINIC_NAME}} — replace with your clinic name
INSERT INTO public.system_settings (key, value, description, category) VALUES
    ('app.name', '"{{CLINIC_NAME}} Patient Portal"', 'Application display name', 'general'),
    ('app.version', '"1.0.0"', 'Current application version', 'general'),
    ('maintenance.enabled', 'false', 'Enable maintenance mode', 'maintenance'),
    ('maintenance.message', '"System is under maintenance. Please try again later."', 'Maintenance mode message', 'maintenance'),
    ('notifications.email.enabled', 'true', 'Enable email notifications', 'notifications'),
    ('notifications.sms.enabled', 'true', 'Enable SMS notifications', 'notifications'),
    ('appointments.max_per_day', '10', 'Maximum appointments per doctor per day', 'appointments'),
    ('appointments.cancellation_hours', '24', 'Hours before appointment for free cancellation', 'appointments'),
    ('export.retention_days', '7', 'Days to keep data export files', 'export')
ON CONFLICT (key) DO NOTHING;

-- ============================================
-- FEATURE FLAGS (seed)
-- ============================================
INSERT INTO public.system_settings (key, value, description, category) VALUES
    ('feature.two_factor_auth', 'true', 'Enable two-factor authentication', 'features'),
    ('feature.passkey_auth', 'false', 'Enable passkey/WebAuthn authentication', 'features'),
    ('feature.video_calls', 'true', 'Enable video call functionality', 'features'),
    ('feature.sms_notifications', 'true', 'Enable SMS notification delivery', 'features'),
    ('feature.email_notifications', 'true', 'Enable email notification delivery', 'features'),
    ('feature.device_sync', 'true', 'Enable device synchronization', 'features'),
    ('feature.dark_mode', 'true', 'Enable dark mode theme toggle', 'features'),
    ('feature.pwa', 'true', 'Enable progressive web app features', 'features')
ON CONFLICT (key) DO NOTHING;

-- ============================================
-- RPC: get_feature_flags()
-- Returns all feature.* keys as a flat JSON object
-- SECURITY DEFINER so authenticated users can read without admin RLS
-- ============================================
CREATE OR REPLACE FUNCTION public.get_feature_flags()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb := '{}'::jsonb;
  rec record;
BEGIN
  FOR rec IN SELECT key, value FROM system_settings WHERE key LIKE 'feature.%'
  LOOP
    result := result || jsonb_build_object(
      replace(rec.key, 'feature.', ''),
      rec.value::boolean
    );
  END LOOP;
  RETURN result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_feature_flags() TO authenticated;
