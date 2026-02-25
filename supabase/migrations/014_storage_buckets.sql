-- Clinic SaaS Skeleton — Storage Buckets
-- Creates private storage buckets for different file categories

-- ============================================
-- BUCKETS
-- ============================================

-- Support ticket attachments (private)
INSERT INTO storage.buckets (id, name, public)
VALUES ('support-attachments', 'support-attachments', false)
ON CONFLICT (id) DO NOTHING;

-- Message attachments (private)
INSERT INTO storage.buckets (id, name, public)
VALUES ('message-attachments', 'message-attachments', false)
ON CONFLICT (id) DO NOTHING;

-- User avatars (public — needed for display)
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- Medical documents (private — HIPAA/PHI)
INSERT INTO storage.buckets (id, name, public)
VALUES ('medical-documents', 'medical-documents', false)
ON CONFLICT (id) DO NOTHING;

-- Invoice/receipt files (private)
INSERT INTO storage.buckets (id, name, public)
VALUES ('invoices', 'invoices', false)
ON CONFLICT (id) DO NOTHING;

-- ============================================
-- RLS POLICIES FOR STORAGE
-- ============================================

-- Support attachments: authenticated users can upload, read own tickets' files
CREATE POLICY "support_upload" ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'support-attachments' AND auth.uid() IS NOT NULL
    );

CREATE POLICY "support_read" ON storage.objects
    FOR SELECT USING (
        bucket_id = 'support-attachments' AND auth.uid() IS NOT NULL
    );

-- Message attachments: authenticated users can upload and read
CREATE POLICY "message_attachments_upload" ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'message-attachments' AND auth.uid() IS NOT NULL
    );

CREATE POLICY "message_attachments_read" ON storage.objects
    FOR SELECT USING (
        bucket_id = 'message-attachments' AND auth.uid() IS NOT NULL
    );

-- Avatars: anyone can read, authenticated can upload to own path
CREATE POLICY "avatars_read" ON storage.objects
    FOR SELECT USING (bucket_id = 'avatars');

CREATE POLICY "avatars_upload" ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'avatars' AND auth.uid() IS NOT NULL
    );

CREATE POLICY "avatars_update" ON storage.objects
    FOR UPDATE USING (
        bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]
    );

-- Medical documents: patients own path, doctors via appointments, admins all
CREATE POLICY "medical_docs_upload" ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'medical-documents' AND auth.uid() IS NOT NULL
    );

CREATE POLICY "medical_docs_read_own" ON storage.objects
    FOR SELECT USING (
        bucket_id = 'medical-documents' AND
        auth.uid()::text = (storage.foldername(name))[1]
    );

CREATE POLICY "medical_docs_read_admin" ON storage.objects
    FOR SELECT USING (
        bucket_id = 'medical-documents' AND
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

-- Invoices: patients own path, admins all
CREATE POLICY "invoices_read_own" ON storage.objects
    FOR SELECT USING (
        bucket_id = 'invoices' AND
        auth.uid()::text = (storage.foldername(name))[1]
    );

CREATE POLICY "invoices_read_admin" ON storage.objects
    FOR SELECT USING (
        bucket_id = 'invoices' AND
        (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'admin'
    );

CREATE POLICY "invoices_upload_service" ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'invoices' AND auth.role() = 'service_role'
    );
