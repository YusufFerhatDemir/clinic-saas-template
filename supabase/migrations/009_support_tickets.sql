-- Clinic SaaS Skeleton — Support Ticket System
-- Tickets + threaded messages + attachments

-- ============================================
-- ENUMS
-- ============================================
CREATE TYPE ticket_status AS ENUM ('open', 'in_progress', 'waiting_customer', 'resolved', 'closed');
CREATE TYPE ticket_priority AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE ticket_category AS ENUM ('technical', 'billing', 'appointment', 'general', 'complaint', 'feedback');

-- ============================================
-- SUPPORT TICKETS TABLE
-- ============================================
CREATE TABLE public.support_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    assigned_to UUID REFERENCES public.users(id) ON DELETE SET NULL,
    subject TEXT NOT NULL,
    description TEXT NOT NULL,
    category ticket_category DEFAULT 'general',
    status ticket_status DEFAULT 'open',
    priority ticket_priority DEFAULT 'medium',
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_support_tickets_user ON public.support_tickets(user_id);
CREATE INDEX idx_support_tickets_assigned ON public.support_tickets(assigned_to);
CREATE INDEX idx_support_tickets_status ON public.support_tickets(status);
CREATE INDEX idx_support_tickets_priority ON public.support_tickets(priority);
CREATE INDEX idx_support_tickets_open ON public.support_tickets(status, created_at DESC)
    WHERE status NOT IN ('resolved', 'closed');

-- ============================================
-- SUPPORT MESSAGES (Thread replies)
-- ============================================
CREATE TABLE public.support_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    attachments JSONB DEFAULT '[]',
    is_internal BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_support_messages_ticket ON public.support_messages(ticket_id);
CREATE INDEX idx_support_messages_sender ON public.support_messages(sender_id);
CREATE INDEX idx_support_messages_created ON public.support_messages(ticket_id, created_at);

-- ============================================
-- RLS
-- ============================================
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;

-- Users can view their own tickets
CREATE POLICY "support_tickets_select_own" ON public.support_tickets
    FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "support_tickets_insert_own" ON public.support_tickets
    FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "support_tickets_update_own" ON public.support_tickets
    FOR UPDATE USING (user_id = auth.uid() AND status = 'open');

CREATE POLICY "support_tickets_all_admin" ON public.support_tickets
    FOR ALL USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- Users can view non-internal messages for their tickets
CREATE POLICY "support_messages_select_own" ON public.support_messages
    FOR SELECT USING (
        NOT is_internal AND
        EXISTS (
            SELECT 1 FROM public.support_tickets st
            WHERE st.id = support_messages.ticket_id AND st.user_id = auth.uid()
        )
    );

CREATE POLICY "support_messages_insert_own" ON public.support_messages
    FOR INSERT WITH CHECK (
        sender_id = auth.uid() AND
        EXISTS (
            SELECT 1 FROM public.support_tickets st
            WHERE st.id = support_messages.ticket_id AND st.user_id = auth.uid()
        )
    );

CREATE POLICY "support_messages_all_admin" ON public.support_messages
    FOR ALL USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- ============================================
-- TRIGGERS
-- ============================================
CREATE TRIGGER update_support_tickets_updated_at
    BEFORE UPDATE ON public.support_tickets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER audit_support_tickets
    AFTER INSERT OR UPDATE OR DELETE ON public.support_tickets
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();
