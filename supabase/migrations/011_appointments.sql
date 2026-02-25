-- Clinic SaaS Skeleton — Appointments & Availability

-- ============================================
-- DOCTOR AVAILABILITY TABLE
-- ============================================
CREATE TABLE public.doctor_availability (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doctor_id UUID NOT NULL REFERENCES public.doctor_profiles(id) ON DELETE CASCADE,
    day_of_week INTEGER NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT valid_time_range CHECK (start_time < end_time),
    CONSTRAINT unique_doctor_day UNIQUE (doctor_id, day_of_week)
);

CREATE INDEX idx_availability_doctor ON public.doctor_availability(doctor_id);

-- ============================================
-- APPOINTMENTS TABLE
-- ============================================
CREATE TABLE public.appointments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL REFERENCES public.doctor_profiles(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    time TIME NOT NULL,
    duration_minutes INTEGER DEFAULT 30,
    type appointment_type DEFAULT 'in_person',
    status appointment_status DEFAULT 'pending',
    location TEXT,
    notes TEXT,
    video_room_url TEXT,
    preferred_dates DATE[],
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_appointments_patient ON public.appointments(patient_id);
CREATE INDEX idx_appointments_doctor ON public.appointments(doctor_id);
CREATE INDEX idx_appointments_date ON public.appointments(date);
CREATE INDEX idx_appointments_status ON public.appointments(status);
CREATE INDEX idx_appointments_upcoming ON public.appointments(date, time)
    WHERE status IN ('pending', 'confirmed');

-- Add FK references from treatments and payments
ALTER TABLE public.treatments
    ADD CONSTRAINT fk_treatments_appointment
    FOREIGN KEY (appointment_id) REFERENCES public.appointments(id) ON DELETE SET NULL;

ALTER TABLE public.payments
    ADD CONSTRAINT fk_payments_appointment
    FOREIGN KEY (appointment_id) REFERENCES public.appointments(id) ON DELETE SET NULL;

ALTER TABLE public.doctor_notes
    ADD CONSTRAINT fk_doctor_notes_appointment
    FOREIGN KEY (appointment_id) REFERENCES public.appointments(id) ON DELETE SET NULL;

-- ============================================
-- RLS
-- ============================================
ALTER TABLE public.doctor_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

-- Doctor availability policies
CREATE POLICY "doctor_availability_select_own" ON public.doctor_availability
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.doctor_profiles dp
            WHERE dp.id = doctor_availability.doctor_id AND dp.user_id = auth.uid()
        )
    );

CREATE POLICY "doctor_availability_insert_own" ON public.doctor_availability
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.doctor_profiles dp
            WHERE dp.id = doctor_availability.doctor_id AND dp.user_id = auth.uid()
        )
    );

CREATE POLICY "doctor_availability_update_own" ON public.doctor_availability
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.doctor_profiles dp
            WHERE dp.id = doctor_availability.doctor_id AND dp.user_id = auth.uid()
        )
    );

CREATE POLICY "doctor_availability_delete_own" ON public.doctor_availability
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM public.doctor_profiles dp
            WHERE dp.id = doctor_availability.doctor_id AND dp.user_id = auth.uid()
        )
    );

-- Patients can view available slots for booking
CREATE POLICY "doctor_availability_select_patients" ON public.doctor_availability
    FOR SELECT USING (is_available = TRUE AND auth.uid() IS NOT NULL);

CREATE POLICY "doctor_availability_select_admin" ON public.doctor_availability
    FOR SELECT USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- Appointment policies
CREATE POLICY "appointments_select_patient" ON public.appointments
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.patient_profiles pp
            WHERE pp.id = appointments.patient_id AND pp.user_id = auth.uid()
        )
    );

CREATE POLICY "appointments_insert_patient" ON public.appointments
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.patient_profiles pp
            WHERE pp.id = appointments.patient_id AND pp.user_id = auth.uid()
        )
    );

CREATE POLICY "appointments_update_patient" ON public.appointments
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.patient_profiles pp
            WHERE pp.id = appointments.patient_id AND pp.user_id = auth.uid()
        )
    );

CREATE POLICY "appointments_select_doctor" ON public.appointments
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.doctor_profiles dp
            WHERE dp.id = appointments.doctor_id AND dp.user_id = auth.uid()
        )
    );

CREATE POLICY "appointments_update_doctor" ON public.appointments
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.doctor_profiles dp
            WHERE dp.id = appointments.doctor_id AND dp.user_id = auth.uid()
        )
    );

CREATE POLICY "appointments_all_admin" ON public.appointments
    FOR ALL USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- ============================================
-- TRIGGERS
-- ============================================
CREATE TRIGGER update_availability_updated_at
    BEFORE UPDATE ON public.doctor_availability
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_appointments_updated_at
    BEFORE UPDATE ON public.appointments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER audit_appointments
    AFTER INSERT OR UPDATE OR DELETE ON public.appointments
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();
