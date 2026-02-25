-- Clinic SaaS Skeleton — Messaging System
-- Internal messaging between patients and doctors with thread support

-- ============================================
-- MESSAGES TABLE
-- ============================================
CREATE TABLE public.messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    subject TEXT,
    body TEXT NOT NULL,
    read_at TIMESTAMPTZ,
    parent_message_id UUID REFERENCES public.messages(id) ON DELETE SET NULL,
    attachments JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT different_users CHECK (sender_id != recipient_id)
);

CREATE INDEX idx_messages_sender ON public.messages(sender_id);
CREATE INDEX idx_messages_recipient ON public.messages(recipient_id);
CREATE INDEX idx_messages_unread ON public.messages(recipient_id, read_at) WHERE read_at IS NULL;
CREATE INDEX idx_messages_thread ON public.messages(parent_message_id);

-- Enable RLS
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Users can view messages they sent or received
CREATE POLICY "messages_select_own" ON public.messages
    FOR SELECT USING (sender_id = auth.uid() OR recipient_id = auth.uid());

-- Users can send messages
CREATE POLICY "messages_insert_own" ON public.messages
    FOR INSERT WITH CHECK (sender_id = auth.uid());

-- Recipients can update their messages (mark as read)
CREATE POLICY "messages_update_recipient" ON public.messages
    FOR UPDATE USING (recipient_id = auth.uid());

-- Admins can view all messages
CREATE POLICY "messages_select_admin" ON public.messages
    FOR SELECT USING (
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );
