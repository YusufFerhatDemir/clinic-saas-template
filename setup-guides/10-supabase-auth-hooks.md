# Supabase Auth Hooks Setup

## Prerequisites
- Supabase project created (see guide 01)
- Edge Functions deployed (`supabase functions deploy`)

## Automatic Steps (CLI)

```bash
# Deploy Edge Functions first
supabase functions deploy send-sms-hook
supabase functions deploy send-email-hook

# Set Edge Function secrets
supabase secrets set TWILIO_ACCOUNT_SID=xxx
supabase secrets set TWILIO_AUTH_TOKEN=xxx
supabase secrets set TWILIO_PHONE_NUMBER=xxx
supabase secrets set RESEND_API_KEY=xxx
```

## Interactive Steps (Playwright MCP)

Claude will guide you through these steps in the browser:

1. Navigate to Supabase Dashboard > Authentication > Hooks
2. Configure **Custom SMS Hook** (for phone auth):
   - **Hook type**: HTTP Request
   - **URL**: `https://YOUR_PROJECT_REF.supabase.co/functions/v1/send-sms-hook`
   - **HTTP Headers**: Add `Authorization: Bearer YOUR_SERVICE_ROLE_KEY`
   - Enable the hook
3. Configure **Custom Email Hook** (optional, for branded emails):
   - **Hook type**: HTTP Request
   - **URL**: `https://YOUR_PROJECT_REF.supabase.co/functions/v1/send-email-hook`
   - **HTTP Headers**: Add `Authorization: Bearer YOUR_SERVICE_ROLE_KEY`
   - Enable the hook
4. Navigate to Authentication > Providers
5. Enable Email provider:
   - Confirm email: Enabled
   - Secure email change: Enabled
6. Enable Phone provider (if using SMS auth):
   - Phone confirmations: Enabled
7. Navigate to Authentication > URL Configuration
8. Set:
   - **Site URL**: {{APP_URL}}
   - **Redirect URLs**: {{APP_URL}}/*, {{STAGING_URL}}/*

## Secrets Collected

| Secret | Where to Store |
|--------|---------------|
| (Uses existing Twilio/Resend secrets) | Supabase Edge Function secrets |

## Verification

```bash
# Test SMS hook (requires a real phone number in test mode)
# Sign up with phone number in the app and verify OTP is received

# Check Edge Function logs
supabase functions logs send-sms-hook --limit 10

# Verify auth settings
curl -s "${VITE_SUPABASE_URL}/auth/v1/settings" \
  -H "apikey: ${VITE_SUPABASE_ANON_KEY}" | jq '.external'
```
