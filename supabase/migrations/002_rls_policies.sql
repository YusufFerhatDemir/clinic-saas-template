-- Clinic SaaS Skeleton — Row Level Security Policies
-- Ensures data isolation between users based on their roles
-- IMPORTANT: Uses app_metadata (NOT user_metadata) for role checks to prevent privilege escalation

-- ============================================
-- ENABLE RLS ON ALL TABLES
-- ============================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vital_signs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.treatments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;

-- ============================================
-- USERS TABLE POLICIES
-- ============================================

-- Users can view their own profile
CREATE POLICY "users_select_own" ON public.users
    FOR SELECT USING (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "users_update_own" ON public.users
    FOR UPDATE USING (auth.uid() = id);

-- Admins can view all users
CREATE POLICY "users_select_admin" ON public.users
    FOR SELECT USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- Admins can update all users
CREATE POLICY "users_update_admin" ON public.users
    FOR UPDATE USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- Doctors can view patients they have appointments with
CREATE POLICY "users_select_doctor_patients" ON public.users
    FOR SELECT USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'doctor' AND
        EXISTS (
            SELECT 1 FROM public.appointments a
            JOIN public.doctor_profiles dp ON dp.id = a.doctor_id
            JOIN public.patient_profiles pp ON pp.id = a.patient_id
            WHERE dp.user_id = auth.uid() AND pp.user_id = users.id
        )
    );

-- ============================================
-- PATIENT PROFILES POLICIES
-- ============================================

CREATE POLICY "patient_profiles_select_own" ON public.patient_profiles
    FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "patient_profiles_update_own" ON public.patient_profiles
    FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "patient_profiles_insert_own" ON public.patient_profiles
    FOR INSERT WITH CHECK (user_id = auth.uid());

-- Doctors can view their patients' profiles (via appointment relationship)
CREATE POLICY "patient_profiles_select_doctor" ON public.patient_profiles
    FOR SELECT USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'doctor' AND
        EXISTS (
            SELECT 1 FROM public.appointments a
            JOIN public.doctor_profiles dp ON dp.id = a.doctor_id
            WHERE dp.user_id = auth.uid() AND a.patient_id = patient_profiles.id
        )
    );

CREATE POLICY "patient_profiles_select_admin" ON public.patient_profiles
    FOR SELECT USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

CREATE POLICY "patient_profiles_update_admin" ON public.patient_profiles
    FOR UPDATE USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- ============================================
-- DOCTOR PROFILES POLICIES
-- ============================================

CREATE POLICY "doctor_profiles_select_own" ON public.doctor_profiles
    FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "doctor_profiles_update_own" ON public.doctor_profiles
    FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "doctor_profiles_insert_own" ON public.doctor_profiles
    FOR INSERT WITH CHECK (user_id = auth.uid());

-- Patients can view approved doctors (for booking)
CREATE POLICY "doctor_profiles_select_approved" ON public.doctor_profiles
    FOR SELECT USING (approved_at IS NOT NULL);

CREATE POLICY "doctor_profiles_select_admin" ON public.doctor_profiles
    FOR SELECT USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

CREATE POLICY "doctor_profiles_update_admin" ON public.doctor_profiles
    FOR UPDATE USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- ============================================
-- VITAL SIGNS POLICIES
-- ============================================

CREATE POLICY "vital_signs_select_patient" ON public.vital_signs
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.patient_profiles pp
            WHERE pp.id = vital_signs.patient_id AND pp.user_id = auth.uid()
        )
    );

CREATE POLICY "vital_signs_insert_patient" ON public.vital_signs
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.patient_profiles pp
            WHERE pp.id = vital_signs.patient_id AND pp.user_id = auth.uid()
        )
    );

CREATE POLICY "vital_signs_select_doctor" ON public.vital_signs
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.appointments a
            JOIN public.doctor_profiles dp ON dp.id = a.doctor_id
            WHERE dp.user_id = auth.uid() AND a.patient_id = vital_signs.patient_id
        )
    );

CREATE POLICY "vital_signs_select_admin" ON public.vital_signs
    FOR SELECT USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- ============================================
-- TREATMENTS POLICIES
-- ============================================

CREATE POLICY "treatments_select_patient" ON public.treatments
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.patient_profiles pp
            WHERE pp.id = treatments.patient_id AND pp.user_id = auth.uid()
        )
    );

CREATE POLICY "treatments_select_doctor" ON public.treatments
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.doctor_profiles dp
            WHERE dp.id = treatments.doctor_id AND dp.user_id = auth.uid()
        )
    );

CREATE POLICY "treatments_insert_doctor" ON public.treatments
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.doctor_profiles dp
            WHERE dp.id = treatments.doctor_id AND dp.user_id = auth.uid()
        )
    );

CREATE POLICY "treatments_update_doctor" ON public.treatments
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.doctor_profiles dp
            WHERE dp.id = treatments.doctor_id AND dp.user_id = auth.uid()
        )
    );

CREATE POLICY "treatments_all_admin" ON public.treatments
    FOR ALL USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- ============================================
-- DOCUMENTS POLICIES
-- ============================================

CREATE POLICY "documents_select_own" ON public.documents
    FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "documents_update_own" ON public.documents
    FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "documents_select_doctor" ON public.documents
    FOR SELECT USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'doctor' AND
        EXISTS (
            SELECT 1 FROM public.appointments a
            JOIN public.doctor_profiles dp ON dp.id = a.doctor_id
            JOIN public.patient_profiles pp ON pp.id = a.patient_id
            WHERE dp.user_id = auth.uid() AND pp.user_id = documents.user_id
        )
    );

CREATE POLICY "documents_all_admin" ON public.documents
    FOR ALL USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- ============================================
-- DEVICES POLICIES
-- ============================================

CREATE POLICY "devices_select_patient" ON public.devices
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.patient_profiles pp
            WHERE pp.id = devices.patient_id AND pp.user_id = auth.uid()
        )
    );

CREATE POLICY "devices_insert_patient" ON public.devices
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.patient_profiles pp
            WHERE pp.id = devices.patient_id AND pp.user_id = auth.uid()
        )
    );

CREATE POLICY "devices_update_patient" ON public.devices
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.patient_profiles pp
            WHERE pp.id = devices.patient_id AND pp.user_id = auth.uid()
        )
    );

CREATE POLICY "devices_delete_patient" ON public.devices
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM public.patient_profiles pp
            WHERE pp.id = devices.patient_id AND pp.user_id = auth.uid()
        )
    );

CREATE POLICY "devices_select_admin" ON public.devices
    FOR SELECT USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- ============================================
-- DOCTOR NOTES POLICIES
-- ============================================

CREATE POLICY "doctor_notes_select_own" ON public.doctor_notes
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.doctor_profiles dp
            WHERE dp.id = doctor_notes.doctor_id AND dp.user_id = auth.uid()
        )
    );

CREATE POLICY "doctor_notes_insert_own" ON public.doctor_notes
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.doctor_profiles dp
            WHERE dp.id = doctor_notes.doctor_id AND dp.user_id = auth.uid()
        )
    );

CREATE POLICY "doctor_notes_update_own" ON public.doctor_notes
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.doctor_profiles dp
            WHERE dp.id = doctor_notes.doctor_id AND dp.user_id = auth.uid()
        )
    );

CREATE POLICY "doctor_notes_delete_own" ON public.doctor_notes
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM public.doctor_profiles dp
            WHERE dp.id = doctor_notes.doctor_id AND dp.user_id = auth.uid()
        )
    );

-- Patients can view non-private notes about them
CREATE POLICY "doctor_notes_select_patient" ON public.doctor_notes
    FOR SELECT USING (
        is_private = FALSE AND
        EXISTS (
            SELECT 1 FROM public.patient_profiles pp
            WHERE pp.id = doctor_notes.patient_id AND pp.user_id = auth.uid()
        )
    );

CREATE POLICY "doctor_notes_select_admin" ON public.doctor_notes
    FOR SELECT USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- ============================================
-- PRESCRIPTIONS POLICIES
-- ============================================

CREATE POLICY "prescriptions_select_doctor" ON public.prescriptions
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.doctor_profiles dp
            WHERE dp.id = prescriptions.doctor_id AND dp.user_id = auth.uid()
        )
    );

CREATE POLICY "prescriptions_insert_doctor" ON public.prescriptions
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.doctor_profiles dp
            WHERE dp.id = prescriptions.doctor_id AND dp.user_id = auth.uid()
        )
    );

CREATE POLICY "prescriptions_update_doctor" ON public.prescriptions
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.doctor_profiles dp
            WHERE dp.id = prescriptions.doctor_id AND dp.user_id = auth.uid()
        )
    );

CREATE POLICY "prescriptions_select_patient" ON public.prescriptions
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.patient_profiles pp
            WHERE pp.id = prescriptions.patient_id AND pp.user_id = auth.uid()
        )
    );

CREATE POLICY "prescriptions_all_admin" ON public.prescriptions
    FOR ALL USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );
