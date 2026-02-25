# Twilio Setup

## Prerequisites
- Twilio account (trial includes free credits)

## Automatic Steps (CLI)

```bash
# Install Twilio CLI
npm install -g twilio-cli

# Login
twilio login

# List available phone numbers (US example)
twilio api:core:available-phone-numbers:local:list --country-code US --sms-enabled
```

## Interactive Steps (Playwright MCP)

Claude will guide you through these steps in the browser:

1. Navigate to https://console.twilio.com
2. From the dashboard, copy:
   - **Account SID** (AC...)
   - **Auth Token** (click to reveal)
3. Go to Phone Numbers > Manage > Buy a Number
4. Purchase a number with SMS capability
5. Copy the phone number (e.g. +1234567890)
6. Go to Messaging > Services
7. Create a new Messaging Service:
   - **Name**: {{CLINIC_NAME}}
   - **Use case**: Notifications
8. Add your phone number as a sender
9. Configure the webhook for incoming messages (optional):
   - **URL**: Your Twilio webhook Edge Function URL
10. Go to Settings > General > Webhooks
11. (Optional) Set up status callback URL for delivery receipts

## Secrets Collected

| Secret | Where to Store |
|--------|---------------|
| `TWILIO_ACCOUNT_SID` | .env, Supabase Edge Function secrets |
| `TWILIO_AUTH_TOKEN` | .env, Supabase Edge Function secrets |
| `TWILIO_PHONE_NUMBER` | .env, Supabase Edge Function secrets |
| `TWILIO_MESSAGING_SERVICE_SID` | .env (optional, for messaging service) |

## Verification

```bash
# Send test SMS
twilio api:core:messages:create \
  --from "$TWILIO_PHONE_NUMBER" \
  --to "+YOUR_PHONE" \
  --body "Test from {{CLINIC_NAME}} setup"

# Or with curl:
curl -X POST "https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json" \
  -u "${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}" \
  -d "From=${TWILIO_PHONE_NUMBER}" \
  -d "To=+YOUR_PHONE" \
  -d "Body=Test from {{CLINIC_NAME}} setup"
```
