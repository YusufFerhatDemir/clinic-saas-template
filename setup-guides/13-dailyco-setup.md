# Daily.co Video Setup

## Prerequisites
- Daily.co account (free tier: 2,000 min/month, 4 participants per room)
- Supabase project created (see guide 01)

## Automatic Steps (CLI)

```bash
# Test API key after setup:
curl -H "Authorization: Bearer ${DAILY_API_KEY}" \
  https://api.daily.co/v1/rooms
```

## Interactive Steps (Playwright MCP)

Claude will guide you through these steps in the browser:

1. Navigate to https://dashboard.daily.co
2. Sign up or sign in to your Daily.co account
3. Navigate to **Developers** tab in the left sidebar
4. Copy your **API Key** from the dashboard
5. Configure room defaults:
   - Navigate to **Rooms** → **Room settings**
   - Set **Max participants**: 2 (for 1:1 consultations)
   - Enable **Recording** if needed (paid feature)
   - Set **Room expiry**: 60 minutes (default consultation length)
6. Configure webhook (optional):
   - Navigate to **Developers** → **Webhooks**
   - Add endpoint URL: `https://{{SUPABASE_URL}}/functions/v1/video-recordings`
   - Select events: `recording.started`, `recording.ready-to-download`, `meeting.ended`
   - Copy the **Webhook Secret**

## Secrets Collected

| Secret | Where to Store |
|--------|---------------|
| `DAILY_API_KEY` | Supabase Edge Function secrets |
| `VITE_DAILY_API_KEY` | .env (frontend, publishable) |
| `DAILY_WEBHOOK_SECRET` | Supabase Edge Function secrets (if webhook enabled) |

## Verification

```bash
# Create a test room
curl -X POST https://api.daily.co/v1/rooms \
  -H "Authorization: Bearer ${DAILY_API_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"properties": {"max_participants": 2, "exp": '$(($(date +%s) + 3600))'}}'

# Delete test room
curl -X DELETE "https://api.daily.co/v1/rooms/ROOM_NAME" \
  -H "Authorization: Bearer ${DAILY_API_KEY}"
```
