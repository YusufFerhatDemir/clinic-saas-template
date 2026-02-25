# Google Calendar API Setup

## Prerequisites
- Google Cloud Console account
- Supabase project created (see guide 01)
- A Google account for testing OAuth flow

## Automatic Steps (CLI)

```bash
# No CLI automation -- Google Cloud Console requires browser interaction
# After setup, test with:
curl -H "Authorization: Bearer ${GOOGLE_ACCESS_TOKEN}" \
  "https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=5"
```

## Interactive Steps (Playwright MCP)

Claude will guide you through these steps in the browser:

### Part 1: Enable Calendar API

1. Navigate to https://console.cloud.google.com
2. Select or create a project for your clinic app
3. Navigate to **APIs & Services** → **Library**
4. Search for "Google Calendar API"
5. Click **Enable**

### Part 2: Create OAuth 2.0 Credentials

1. Navigate to **APIs & Services** → **Credentials**
2. Click **+ CREATE CREDENTIALS** → **OAuth client ID**
3. If prompted, configure the **OAuth consent screen** first:
   - **App name**: {{CLINIC_NAME}}
   - **User support email**: {{SUPPORT_EMAIL}}
   - **Authorized domains**: {{PRODUCTION_DOMAIN}}
   - **Scopes**: Add `https://www.googleapis.com/auth/calendar.events`
4. Back to Credentials → **OAuth client ID**:
   - **Application type**: Web application
   - **Name**: {{APP_SLUG}}-calendar-sync
   - **Authorized redirect URIs**:
     - `https://{{SUPABASE_URL}}/functions/v1/google-calendar-callback`
     - `http://localhost:54321/functions/v1/google-calendar-callback` (local dev)
5. Copy the **Client ID** and **Client Secret**

### Part 3: Configure Supabase Secrets

```bash
supabase secrets set GOOGLE_CALENDAR_CLIENT_ID=your_client_id
supabase secrets set GOOGLE_CALENDAR_CLIENT_SECRET=your_client_secret
supabase secrets set GOOGLE_CALENDAR_REDIRECT_URI=https://{{SUPABASE_URL}}/functions/v1/google-calendar-callback
```

## Secrets Collected

| Secret | Where to Store |
|--------|---------------|
| `GOOGLE_CALENDAR_CLIENT_ID` | Supabase Edge Function secrets |
| `GOOGLE_CALENDAR_CLIENT_SECRET` | Supabase Edge Function secrets |
| `GOOGLE_CALENDAR_REDIRECT_URI` | Supabase Edge Function secrets |

## Verification

```bash
# Test the auth flow by calling the auth edge function
curl "https://{{SUPABASE_URL}}/functions/v1/google-calendar-auth" \
  -H "Authorization: Bearer YOUR_USER_JWT"
# Should return a Google OAuth consent URL
```
