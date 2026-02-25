# External Integrations — {{CLINIC_NAME}}

## Supabase (Backend)
- **Purpose**: Database, Auth, Storage, Edge Functions
- **Dashboard**: https://supabase.com/dashboard/project/{{SUPABASE_REF}}
- **Edge Functions**: All backend logic runs as Supabase Edge Functions
- **Auth Hooks**: Custom email + SMS templates via Edge Function hooks

## Stripe (Payments)
- **Purpose**: Payment processing (credit card, invoicing)
- **Dashboard**: https://dashboard.stripe.com
- **Webhook Events**: payment_intent.succeeded, payment_intent.payment_failed, charge.dispute.created, charge.refunded, invoice.payment_failed, customer.subscription.*
- **Edge Functions**: `create-payment-intent`, `stripe-webhook`, `stripe-refund`, `payment-methods`

## Resend (Email)
- **Purpose**: Transactional email delivery
- **Dashboard**: https://resend.com
- **Templates**: Welcome, appointment confirmation, payment receipt, etc.
- **Edge Function**: `send-email`

## Twilio (SMS)
- **Purpose**: SMS notifications and OTP verification
- **Dashboard**: https://console.twilio.com
- **Edge Functions**: `send-sms`, `send-sms-hook` (Supabase Auth hook)

## Sentry (Monitoring)
- **Purpose**: Error tracking, performance monitoring
- **Dashboard**: https://{{SENTRY_API_BASE}}/organizations/
- **Frontend**: Lazy-loaded, PHI-scrubbed, rate-limited
- **Backend**: Bi-directional Sentry ↔ GitHub issue sync

## Upstash Redis (Caching)
- **Purpose**: Rate limiting, caching
- **Dashboard**: https://console.upstash.com
- **Pattern**: Redis primary, in-memory fallback

## Cloudflare Pages (Deploy)
- **Purpose**: Static site hosting (frontend)
- **Dashboard**: https://dash.cloudflare.com
- **Environments**: Production + Staging

## Daily.co (Video) — Optional
- **Purpose**: Video consultation rooms
- **Dashboard**: https://dashboard.daily.co
- **Edge Function**: `video-recordings`

## Google Calendar — Optional
- **Purpose**: Appointment sync to Google Calendar
- **Console**: https://console.cloud.google.com
- **Edge Functions**: `google-calendar-auth`, `google-calendar-callback`, `google-calendar-sync`
