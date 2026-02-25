-- Clinic SaaS Skeleton — Helper Functions
-- Role-check functions and updated_at trigger
-- All use SECURITY DEFINER + SET search_path = '' to prevent search_path injection

-- ============================================
-- ROLE CHECK: is_admin()
-- ============================================
-- Uses app_metadata (server-managed, tamper-proof) NOT user_metadata
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    RETURN COALESCE(
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin',
        FALSE
    );
END;
$$;

-- Overload accepting explicit user_id (for use in triggers/functions)
CREATE OR REPLACE FUNCTION public.is_admin(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.users WHERE id = p_user_id AND role = 'admin'
    );
END;
$$;

-- ============================================
-- ROLE CHECK: is_doctor()
-- ============================================
CREATE OR REPLACE FUNCTION public.is_doctor()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    RETURN COALESCE(
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'doctor',
        FALSE
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_doctor(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.users WHERE id = p_user_id AND role = 'doctor'
    );
END;
$$;

-- ============================================
-- ROLE CHECK: is_patient()
-- ============================================
CREATE OR REPLACE FUNCTION public.is_patient()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    RETURN COALESCE(
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'patient',
        FALSE
    );
END;
$$;

-- ============================================
-- ROLE GETTER: get_user_role()
-- ============================================
CREATE OR REPLACE FUNCTION public.get_user_role(p_user_id UUID)
RETURNS user_role
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_role public.user_role;
BEGIN
    SELECT u.role INTO v_role FROM public.users u WHERE u.id = p_user_id;
    RETURN v_role;
END;
$$;

-- ============================================
-- RELATIONSHIP CHECK: doctor_has_patient()
-- ============================================
CREATE OR REPLACE FUNCTION public.doctor_has_patient(
    p_doctor_user_id UUID,
    p_patient_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.appointments a
        JOIN public.doctor_profiles dp ON dp.id = a.doctor_id
        JOIN public.patient_profiles pp ON pp.id = a.patient_id
        WHERE dp.user_id = p_doctor_user_id
        AND pp.user_id = p_patient_user_id
    );
END;
$$;

-- ============================================
-- UPDATED_AT TRIGGER FUNCTION
-- ============================================
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- Apply updated_at triggers to all tables with updated_at column
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON public.users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_patient_profiles_updated_at BEFORE UPDATE ON public.patient_profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_doctor_profiles_updated_at BEFORE UPDATE ON public.doctor_profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_treatments_updated_at BEFORE UPDATE ON public.treatments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_documents_updated_at BEFORE UPDATE ON public.documents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_devices_updated_at BEFORE UPDATE ON public.devices
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_doctor_notes_updated_at BEFORE UPDATE ON public.doctor_notes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_prescriptions_updated_at BEFORE UPDATE ON public.prescriptions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================
-- GRANT PERMISSIONS
-- ============================================
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_doctor() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_doctor(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_patient() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_role(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.doctor_has_patient(UUID, UUID) TO authenticated;
