-- Clinic SaaS Skeleton — Base Schema
-- Core tables extending Supabase auth.users for a multi-role clinic portal
-- Roles: patient, doctor, admin

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "pgcrypto" SCHEMA extensions;

-- ============================================
-- CUSTOM TYPES (ENUMS)
-- ============================================

CREATE TYPE user_role AS ENUM ('patient', 'doctor', 'admin');
CREATE TYPE user_status AS ENUM ('active', 'pending', 'suspended', 'inactive');
CREATE TYPE appointment_type AS ENUM ('in_person', 'video', 'phone', 'emergency');
CREATE TYPE appointment_status AS ENUM ('pending', 'confirmed', 'completed', 'cancelled', 'no_show');
CREATE TYPE treatment_status AS ENUM ('scheduled', 'in_progress', 'completed', 'cancelled');
CREATE TYPE payment_status AS ENUM ('pending', 'processing', 'succeeded', 'failed', 'refunded');
CREATE TYPE document_status AS ENUM ('pending', 'signed', 'expired', 'revoked');
CREATE TYPE device_status AS ENUM ('connected', 'disconnected', 'syncing', 'error');
CREATE TYPE prescription_status AS ENUM ('active', 'completed', 'cancelled');
CREATE TYPE note_type AS ENUM ('consultation', 'follow_up', 'lab_result', 'general');
CREATE TYPE notification_type AS ENUM ('appointment', 'message', 'payment', 'system', 'reminder');

-- ============================================
-- 1. USERS TABLE (extends Supabase auth.users)
-- ============================================
CREATE TABLE public.users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL UNIQUE,
    phone TEXT,
    phone_verified BOOLEAN DEFAULT FALSE,
    role user_role DEFAULT 'patient',
    status user_status DEFAULT 'active',
    language TEXT DEFAULT 'en',
    notification_email BOOLEAN DEFAULT TRUE,
    notification_sms BOOLEAN DEFAULT FALSE,
    dark_mode BOOLEAN DEFAULT FALSE,
    two_factor_enabled BOOLEAN DEFAULT FALSE,
    two_factor_secret TEXT,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_users_role ON public.users(role);
CREATE INDEX idx_users_status ON public.users(status);
CREATE INDEX idx_users_email ON public.users(email);

-- ============================================
-- 2. PATIENT PROFILES TABLE
-- ============================================
CREATE TABLE public.patient_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    date_of_birth DATE,
    gender TEXT,
    address TEXT,
    city TEXT,
    postal_code TEXT,
    country TEXT,
    avatar_url TEXT,
    medical_id TEXT UNIQUE,
    emergency_contact_name TEXT,
    emergency_contact_phone TEXT,
    emergency_contact_relationship TEXT,
    allergies TEXT[] DEFAULT '{}',
    supplements TEXT[] DEFAULT '{}',
    medical_history JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT unique_patient_user UNIQUE (user_id)
);

-- Generate medical ID on insert
-- {{ID_PREFIX}} — replace with your clinic's ID prefix (e.g., "CLI", "MED")
CREATE OR REPLACE FUNCTION generate_medical_id()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.medical_id IS NULL THEN
        NEW.medical_id := '{{ID_PREFIX}}-' || TO_CHAR(NOW(), 'YYYY') || '-' ||
                          LPAD(FLOOR(RANDOM() * 100000)::TEXT, 5, '0');
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_medical_id
    BEFORE INSERT ON public.patient_profiles
    FOR EACH ROW
    EXECUTE FUNCTION generate_medical_id();

CREATE INDEX idx_patient_user ON public.patient_profiles(user_id);
CREATE INDEX idx_patient_medical_id ON public.patient_profiles(medical_id);

-- ============================================
-- 3. DOCTOR PROFILES TABLE
-- ============================================
CREATE TABLE public.doctor_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    title TEXT,
    specialization TEXT[] DEFAULT '{}',
    license_number TEXT NOT NULL UNIQUE,
    bio TEXT,
    avatar_url TEXT,
    approved_by UUID REFERENCES public.users(id),
    approved_at TIMESTAMPTZ,
    available_for_emergency BOOLEAN DEFAULT FALSE,
    consultation_fee_cents INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT unique_doctor_user UNIQUE (user_id)
);

CREATE INDEX idx_doctor_user ON public.doctor_profiles(user_id);
CREATE INDEX idx_doctor_license ON public.doctor_profiles(license_number);
CREATE INDEX idx_doctor_emergency ON public.doctor_profiles(available_for_emergency)
    WHERE available_for_emergency = TRUE;

-- ============================================
-- 4. VITAL SIGNS TABLE
-- ============================================
CREATE TABLE public.vital_signs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
    recorded_at TIMESTAMPTZ DEFAULT NOW(),
    blood_pressure_systolic INTEGER,
    blood_pressure_diastolic INTEGER,
    heart_rate INTEGER,
    temperature NUMERIC(4,1),
    weight NUMERIC(5,2),
    height NUMERIC(5,2),
    oxygen_saturation INTEGER,
    blood_glucose INTEGER,
    source TEXT DEFAULT 'manual',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT valid_blood_pressure CHECK (
        (blood_pressure_systolic IS NULL OR blood_pressure_systolic BETWEEN 60 AND 250) AND
        (blood_pressure_diastolic IS NULL OR blood_pressure_diastolic BETWEEN 40 AND 150)
    ),
    CONSTRAINT valid_heart_rate CHECK (heart_rate IS NULL OR heart_rate BETWEEN 30 AND 250),
    CONSTRAINT valid_oxygen CHECK (oxygen_saturation IS NULL OR oxygen_saturation BETWEEN 70 AND 100)
);

CREATE INDEX idx_vitals_patient ON public.vital_signs(patient_id);
CREATE INDEX idx_vitals_recorded ON public.vital_signs(recorded_at DESC);
CREATE INDEX idx_vitals_patient_date ON public.vital_signs(patient_id, recorded_at DESC);

-- ============================================
-- 5. TREATMENTS TABLE
-- ============================================
CREATE TABLE public.treatments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
    doctor_id UUID REFERENCES public.doctor_profiles(id) ON DELETE SET NULL,
    appointment_id UUID, -- FK added in 011_appointments.sql
    date DATE NOT NULL,
    type TEXT NOT NULL,
    duration_minutes INTEGER DEFAULT 60,
    status treatment_status DEFAULT 'scheduled',
    dosage TEXT,
    products TEXT[] DEFAULT '{}',
    notes TEXT,
    branch TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_treatments_patient ON public.treatments(patient_id);
CREATE INDEX idx_treatments_doctor ON public.treatments(doctor_id);
CREATE INDEX idx_treatments_date ON public.treatments(date);
CREATE INDEX idx_treatments_status ON public.treatments(status);

-- ============================================
-- 6. DOCUMENTS TABLE
-- ============================================
CREATE TABLE public.documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    type TEXT NOT NULL,
    status document_status DEFAULT 'pending',
    storage_path TEXT,
    file_size_bytes BIGINT,
    mime_type TEXT,
    signed_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_documents_user ON public.documents(user_id);
CREATE INDEX idx_documents_type ON public.documents(type);
CREATE INDEX idx_documents_status ON public.documents(status);

-- ============================================
-- 7. DEVICES TABLE (Remote Monitoring)
-- ============================================
CREATE TABLE public.devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    manufacturer TEXT,
    model TEXT,
    status device_status DEFAULT 'disconnected',
    battery_level INTEGER CHECK (battery_level IS NULL OR battery_level BETWEEN 0 AND 100),
    firmware_version TEXT,
    last_sync_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_devices_patient ON public.devices(patient_id);
CREATE INDEX idx_devices_status ON public.devices(status);

-- ============================================
-- 8. DOCTOR NOTES TABLE
-- ============================================
CREATE TABLE public.doctor_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doctor_id UUID NOT NULL REFERENCES public.doctor_profiles(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
    appointment_id UUID, -- FK added in 011_appointments.sql
    note_type note_type DEFAULT 'general',
    content TEXT NOT NULL,
    is_private BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notes_doctor ON public.doctor_notes(doctor_id);
CREATE INDEX idx_notes_patient ON public.doctor_notes(patient_id);

-- ============================================
-- 9. PRESCRIPTIONS TABLE
-- ============================================
CREATE TABLE public.prescriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doctor_id UUID NOT NULL REFERENCES public.doctor_profiles(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
    medication_name TEXT NOT NULL,
    dosage TEXT NOT NULL,
    frequency TEXT NOT NULL,
    duration TEXT,
    instructions TEXT,
    status prescription_status DEFAULT 'active',
    start_date DATE DEFAULT CURRENT_DATE,
    end_date DATE,
    refills_remaining INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_prescriptions_doctor ON public.prescriptions(doctor_id);
CREATE INDEX idx_prescriptions_patient ON public.prescriptions(patient_id);
CREATE INDEX idx_prescriptions_status ON public.prescriptions(status);
CREATE INDEX idx_prescriptions_active ON public.prescriptions(patient_id, status)
    WHERE status = 'active';

-- ============================================
-- GRANT PERMISSIONS
-- ============================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated;
