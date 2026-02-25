# Edge Functions — {{CLINIC_NAME}}

## Shared Utilities (`_shared/`)

| File | Purpose |
|------|---------|
| `cors.ts` | Dynamic CORS origin validation |
| `rateLimit.ts` | Redis + in-memory rate limiting |
| `logger.ts` | Structured JSON logger |
| `hmac.ts` | Webhook HMAC signature verification |
| `safeError.ts` | Safe error responses (no stack traces) |
| `phi-masking.ts` | PII/PHI data masking |
| `webhook-utils.ts` | Webhook dedup + store mapping |
| `github.ts` | GitHub issue creation |
| `webauthn-config.ts` | WebAuthn configuration |
| `crypto-utils.ts` | Cryptographic utilities |
| `google-calendar.ts` | Google Calendar API helpers |

## Communication

| Function | Purpose | Auth |
|----------|---------|------|
| `send-email` | Send email via Resend | Service role |
| `send-sms` | Send SMS via Twilio | Service role |
| `send-auth-email-hook` | Custom auth email templates | Supabase Auth hook |
| `send-sms-hook` | Phone OTP via Twilio | Supabase Auth hook |

## Auth

| Function | Purpose | Auth |
|----------|---------|------|
| `admin-create-user` | Admin creates new users | Admin role |
| `passkey-registration-options` | WebAuthn registration challenge | Authenticated |
| `passkey-registration-verify` | WebAuthn registration verification | Authenticated |
| `passkey-authentication-options` | WebAuthn login challenge | Public |
| `passkey-authentication-verify` | WebAuthn login verification | Public |
| `passkey-token-refresh` | Refresh custom JWT | Authenticated |
| `passkey-revoke-token` | Revoke refresh token | Authenticated |

## Payments

| Function | Purpose | Auth |
|----------|---------|------|
| `create-payment-intent` | Create Stripe payment | Authenticated |
| `stripe-webhook` | Handle Stripe events | HMAC |
| `stripe-refund` | Process refunds | Admin/Doctor |
| `payment-methods` | CRUD payment methods | Authenticated |

## GDPR

| Function | Purpose | Auth |
|----------|---------|------|
| `gdpr-delete-account` | 5-action account deletion | Authenticated |
| `data-export` | ZIP data export | Authenticated |

## Webhooks

| Function | Purpose | Auth |
|----------|---------|------|
| `sentry-webhook` | Sentry → GitHub issue sync | HMAC |
| `resend-webhook` | Email delivery status | HMAC |
| `twilio-webhook` | SMS delivery status | HMAC |

## Scheduling

| Function | Purpose | Auth |
|----------|---------|------|
| `appointment-reminder` | Cron-based reminders | Cron |

## Media

| Function | Purpose | Auth |
|----------|---------|------|
| `generate-invoice-pdf` | PDF invoice/report | Authenticated |
| `video-recordings` | Daily.co recording management | Authenticated |

## Calendar

| Function | Purpose | Auth |
|----------|---------|------|
| `google-calendar-auth` | Google OAuth initiation | Authenticated |
| `google-calendar-callback` | Google OAuth callback | Public (redirect) |
| `google-calendar-sync` | Sync appointments | Authenticated |

## Deploy

```bash
# Deploy single function
supabase functions deploy send-email

# Deploy all functions
supabase functions deploy

# Set secrets
supabase secrets set KEY=VALUE
```
