# Security — {{CLINIC_NAME}}

## Authentication

- **Primary**: Email + password (Supabase Auth)
- **OAuth**: Google, Apple (optional)
- **MFA**: TOTP via Supabase MFA (optional)
- **Passkey**: WebAuthn / FIDO2 (optional)

## Authorization

### RLS (Row Level Security)
- Enabled on ALL tables
- Policies use `app_metadata` (not `user_metadata`)
- Helper functions: `is_admin()`, `is_doctor()`, `is_patient()`

### Route Guards
- `PatientRoute` — patient role required
- `DoctorRoute` — doctor role + approved status
- `AdminRoute` — admin role required
- `StaffRoute` — doctor OR admin

## Data Protection

### PHI Access Logging
- All PHI access logged to `phi_access_logs` table
- Fire-and-forget pattern (no UX impact)
- Admin dashboard for access audit

### Data Masking
- DB-level: `patient_profiles_summary` view (masked email/phone)
- Client-level: `maskEmail()`, `maskPhone()` utilities
- Sentry: `scrubPhiFromString()` strips PHI from error events

### Audit Logging
- Server-side triggers on all sensitive tables
- Timestamp noise suppression (skip `updated_at`-only changes)
- Admin dashboard with filters and export

## Session Management

- Idle timeout: 20 minutes (configurable)
- Session timebox: 7 days
- Inactivity timeout: 3 days

## Rate Limiting

- Redis (Upstash) primary, in-memory fallback
- Per-endpoint configurable limits
- Sliding window algorithm

## GDPR Compliance

- Account deletion: 5-action lifecycle, 14-day grace period
- Data export: ZIP download of all user data
- Consent management: Cookie/privacy preferences

## Webhook Security

- HMAC signature verification for all inbound webhooks
- Supported: Stripe, Sentry, Resend, Twilio, GitHub, Daily.co

## Secret Management

Three-tier model:
1. `.env` — local development only
2. GitHub Secrets — CI/CD (Actions + Dependabot)
3. Supabase Secrets — Edge Functions

**Warning**: Never use `SUPABASE_` prefix for custom secrets — CLI silently skips.

## Content Security

- HTML sanitization via DOMPurify for user-generated content
- XSS prevention on all rendered user input
- Safe error responses (no stack traces in production)
