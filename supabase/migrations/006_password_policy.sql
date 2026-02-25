-- Clinic SaaS Skeleton — Password Policy RPC
-- Returns password policy settings from system_settings table
-- SECURITY DEFINER bypasses RLS (system_settings is admin-only)
-- Accessible by anon (signup) and authenticated (password change) users

-- Seed password policy settings
INSERT INTO public.system_settings (key, value, description, category) VALUES
    ('security.password_min_length', '8', 'Minimum password length', 'security'),
    ('security.require_special_char', 'true', 'Require at least one special character', 'security'),
    ('security.require_number', 'true', 'Require at least one number', 'security')
ON CONFLICT (key) DO NOTHING;

-- ============================================
-- RPC: get_password_policy()
-- ============================================
CREATE OR REPLACE FUNCTION public.get_password_policy()
RETURNS JSONB AS $$
DECLARE
    v_min_length INT;
    v_require_special_char BOOLEAN;
    v_require_number BOOLEAN;
BEGIN
    SELECT COALESCE(
        (SELECT value::INT FROM public.system_settings WHERE key = 'security.password_min_length'),
        8
    ) INTO v_min_length;

    SELECT COALESCE(
        (SELECT value::BOOLEAN FROM public.system_settings WHERE key = 'security.require_special_char'),
        TRUE
    ) INTO v_require_special_char;

    SELECT COALESCE(
        (SELECT value::BOOLEAN FROM public.system_settings WHERE key = 'security.require_number'),
        TRUE
    ) INTO v_require_number;

    -- Safety floor: minimum 6 characters regardless of setting
    IF v_min_length < 6 THEN
        v_min_length := 6;
    END IF;

    RETURN jsonb_build_object(
        'minLength', v_min_length,
        'requireSpecialChar', v_require_special_char,
        'requireNumber', v_require_number
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Allow anonymous users (signup page) to call this function
GRANT EXECUTE ON FUNCTION public.get_password_policy() TO anon;
GRANT EXECUTE ON FUNCTION public.get_password_policy() TO authenticated;
