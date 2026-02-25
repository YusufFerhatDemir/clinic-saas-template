-- Clinic SaaS Skeleton — Registration Trigger
-- Creates user record + role-specific profile on auth.users INSERT
-- Key patterns:
--   1. Explicit ::enum_type casts (PL/pgSQL TEXT -> enum requires explicit cast)
--   2. EXCEPTION handler prevents trigger errors from blocking signups
--   3. ON CONFLICT DO NOTHING for idempotency
--   4. Reads role from raw_user_meta_data (set during signup)
--   5. Doctors start as 'pending', patients as 'active'

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $function$
DECLARE
  v_role TEXT;
  v_first_name TEXT;
  v_last_name TEXT;
  v_license_number TEXT;
  v_date_of_birth TEXT;
  v_gender TEXT;
BEGIN
  v_role := COALESCE(NEW.raw_user_meta_data->>'role', 'patient');
  v_first_name := COALESCE(NEW.raw_user_meta_data->>'first_name', '');
  v_last_name := COALESCE(NEW.raw_user_meta_data->>'last_name', '');
  v_license_number := NEW.raw_user_meta_data->>'license_number';
  v_date_of_birth := NEW.raw_user_meta_data->>'date_of_birth';
  v_gender := NEW.raw_user_meta_data->>'gender';

  -- Create user record (explicit enum casts required in PL/pgSQL)
  INSERT INTO users (id, email, role, status, phone)
  VALUES (
    NEW.id,
    NEW.email,
    v_role::user_role,
    CASE WHEN v_role = 'patient' THEN 'active'::user_status ELSE 'pending'::user_status END,
    NEW.phone
  )
  ON CONFLICT (id) DO NOTHING;

  -- Create role-specific profile
  IF v_role = 'doctor' THEN
    INSERT INTO doctor_profiles (
      user_id, first_name, last_name, license_number
    )
    VALUES (
      NEW.id, v_first_name, v_last_name, COALESCE(v_license_number, '')
    )
    ON CONFLICT (user_id) DO NOTHING;
  ELSIF v_role = 'patient' THEN
    INSERT INTO patient_profiles (
      user_id, first_name, last_name,
      date_of_birth, gender
    )
    VALUES (
      NEW.id, v_first_name, v_last_name,
      NULLIF(v_date_of_birth, '')::DATE, v_gender
    )
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  -- Sync role to app_metadata for JWT-based RLS checks
  UPDATE auth.users
  SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb)
    || jsonb_build_object('role', v_role)
    || jsonb_build_object('status', CASE WHEN v_role = 'patient' THEN 'active' ELSE 'pending' END)
  WHERE id = NEW.id;

  RETURN NEW;

EXCEPTION
  WHEN OTHERS THEN
    RAISE LOG 'handle_new_user error for user % (%): SQLSTATE=%, SQLERRM=%',
      NEW.id, NEW.email, SQLSTATE, SQLERRM;
    RETURN NEW;
END;
$function$;

-- Create trigger on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Index for faster pending user queries
CREATE INDEX IF NOT EXISTS idx_users_pending ON public.users(status)
    WHERE status = 'pending';

-- View for pending registrations (admin panel)
CREATE OR REPLACE VIEW pending_registrations AS
SELECT
    u.id,
    u.email,
    u.phone,
    u.role,
    u.status,
    u.created_at,
    CASE
        WHEN u.role = 'patient' THEN pp.first_name
        WHEN u.role = 'doctor' THEN dp.first_name
    END as first_name,
    CASE
        WHEN u.role = 'patient' THEN pp.last_name
        WHEN u.role = 'doctor' THEN dp.last_name
    END as last_name,
    dp.license_number,
    dp.title,
    dp.specialization
FROM public.users u
LEFT JOIN public.patient_profiles pp ON pp.user_id = u.id AND u.role = 'patient'
LEFT JOIN public.doctor_profiles dp ON dp.user_id = u.id AND u.role = 'doctor'
WHERE u.status = 'pending'
ORDER BY u.created_at DESC;

GRANT SELECT ON pending_registrations TO authenticated;
