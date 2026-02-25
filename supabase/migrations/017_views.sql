-- Clinic SaaS Skeleton — Masked Views
-- Views that expose only non-sensitive fields for patient listings
-- Uses security_invoker = true so RLS policies on underlying tables still apply

-- ============================================
-- 1. PATIENT PROFILES SUMMARY (masked)
-- ============================================
-- Doctors/admins use this for patient lists instead of querying
-- the full patient_profiles table with PII (address, emergency contacts, etc.)
CREATE VIEW public.patient_profiles_summary
WITH (security_invoker = true)
AS
SELECT
  pp.id,
  pp.user_id,
  pp.first_name,
  pp.last_name,
  pp.medical_id,
  pp.avatar_url,
  pp.gender,
  EXTRACT(YEAR FROM AGE(pp.date_of_birth))::INT AS age,
  pp.city,
  pp.country,
  (pp.medical_history IS NOT NULL AND pp.medical_history != '[]'::jsonb) AS has_medical_history,
  (pp.allergies IS NOT NULL AND array_length(pp.allergies, 1) > 0) AS has_allergies,
  pp.created_at,
  pp.updated_at
FROM public.patient_profiles pp;

-- ============================================
-- 2. PENDING REGISTRATIONS (admin view)
-- ============================================
-- Already created in 004_registration_trigger.sql

-- ============================================
-- 3. ACTIVE APPOINTMENTS (today + upcoming)
-- ============================================
CREATE VIEW public.upcoming_appointments
WITH (security_invoker = true)
AS
SELECT
  a.id,
  a.patient_id,
  a.doctor_id,
  a.date,
  a.time,
  a.duration_minutes,
  a.type,
  a.status,
  a.location,
  a.video_room_url,
  pp.first_name AS patient_first_name,
  pp.last_name AS patient_last_name,
  pp.medical_id AS patient_medical_id,
  dp.first_name AS doctor_first_name,
  dp.last_name AS doctor_last_name,
  dp.title AS doctor_title,
  dp.specialization AS doctor_specialization
FROM public.appointments a
JOIN public.patient_profiles pp ON pp.id = a.patient_id
JOIN public.doctor_profiles dp ON dp.id = a.doctor_id
WHERE a.date >= CURRENT_DATE
  AND a.status IN ('pending', 'confirmed')
ORDER BY a.date, a.time;

-- ============================================
-- 4. ADMIN DASHBOARD: User statistics
-- ============================================
CREATE OR REPLACE FUNCTION public.get_user_statistics()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
BEGIN
  IF (auth.jwt() -> 'app_metadata' ->> 'role')::text != 'admin' THEN
    RAISE EXCEPTION 'Access denied: admin role required';
  END IF;

  SELECT jsonb_build_object(
    'total_users', (SELECT COUNT(*) FROM users),
    'patients', (SELECT COUNT(*) FROM users WHERE role = 'patient'),
    'doctors', (SELECT COUNT(*) FROM users WHERE role = 'doctor'),
    'admins', (SELECT COUNT(*) FROM users WHERE role = 'admin'),
    'active', (SELECT COUNT(*) FROM users WHERE status = 'active'),
    'pending', (SELECT COUNT(*) FROM users WHERE status = 'pending'),
    'suspended', (SELECT COUNT(*) FROM users WHERE status = 'suspended'),
    'new_today', (SELECT COUNT(*) FROM users WHERE created_at::date = CURRENT_DATE),
    'new_this_week', (SELECT COUNT(*) FROM users WHERE created_at >= CURRENT_DATE - INTERVAL '7 days'),
    'new_this_month', (SELECT COUNT(*) FROM users WHERE created_at >= CURRENT_DATE - INTERVAL '30 days')
  ) INTO v_result;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_user_statistics() TO authenticated;
