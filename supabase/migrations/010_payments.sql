-- Clinic SaaS Skeleton — Payments System
-- Stripe-integrated payment tracking

-- ============================================
-- PAYMENTS TABLE
-- ============================================
CREATE TABLE public.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
    stripe_payment_intent_id TEXT UNIQUE,
    stripe_customer_id TEXT,
    amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
    currency TEXT DEFAULT 'EUR',
    status payment_status DEFAULT 'pending',
    description TEXT,
    treatment_id UUID REFERENCES public.treatments(id) ON DELETE SET NULL,
    appointment_id UUID, -- FK added in 011_appointments.sql
    invoice_url TEXT,
    receipt_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_payments_patient ON public.payments(patient_id);
CREATE INDEX idx_payments_status ON public.payments(status);
CREATE INDEX idx_payments_stripe ON public.payments(stripe_payment_intent_id);
CREATE INDEX idx_payments_date ON public.payments(created_at DESC);

-- ============================================
-- PAYMENT METHODS TABLE
-- ============================================
CREATE TABLE public.payment_methods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    stripe_payment_method_id TEXT UNIQUE,
    type TEXT NOT NULL DEFAULT 'card',
    brand TEXT,
    last4 TEXT,
    exp_month INTEGER,
    exp_year INTEGER,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_payment_methods_user ON public.payment_methods(user_id);

-- ============================================
-- RLS
-- ============================================
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;

-- Patients can view their own payments
CREATE POLICY "payments_select_patient" ON public.payments
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.patient_profiles pp
            WHERE pp.id = payments.patient_id AND pp.user_id = auth.uid()
        )
    );

CREATE POLICY "payments_all_admin" ON public.payments
    FOR ALL USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- Service role for webhook processing
CREATE POLICY "payments_service_role" ON public.payments
    FOR ALL USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');

-- Payment methods: users manage their own
CREATE POLICY "payment_methods_select_own" ON public.payment_methods
    FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "payment_methods_insert_own" ON public.payment_methods
    FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "payment_methods_update_own" ON public.payment_methods
    FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "payment_methods_delete_own" ON public.payment_methods
    FOR DELETE USING (user_id = auth.uid());

-- ============================================
-- TRIGGERS
-- ============================================
CREATE TRIGGER update_payments_updated_at
    BEFORE UPDATE ON public.payments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_payment_methods_updated_at
    BEFORE UPDATE ON public.payment_methods
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER audit_payments
    AFTER INSERT OR UPDATE OR DELETE ON public.payments
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();
