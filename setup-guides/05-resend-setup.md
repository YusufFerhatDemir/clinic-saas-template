# Resend Setup

## Prerequisites
- Resend account (free tier: 100 emails/day)
- Domain with DNS access for verification

## Automatic Steps (CLI)

```bash
# No CLI tool needed -- API key is sufficient
# Test with curl after setup:
curl -X POST https://api.resend.com/emails \
  -H "Authorization: Bearer ${RESEND_API_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"from":"test@yourdomain.com","to":"you@email.com","subject":"Test","text":"Hello"}'
```

## Interactive Steps (Playwright MCP)

Claude will guide you through these steps in the browser:

1. Navigate to https://resend.com/domains
2. Click "Add Domain"
3. Enter your sending domain (e.g. `mail.yourdomain.com`)
4. Add the DNS records shown:
   - **SPF** record (TXT)
   - **DKIM** records (CNAME x3)
   - **DMARC** record (TXT, optional but recommended)
5. Wait for DNS propagation and click "Verify"
6. Navigate to https://resend.com/api-keys
7. Create a new API key:
   - **Name**: {{APP_SLUG}}-production
   - **Permission**: Sending access
   - **Domain**: Your verified domain
8. Copy the API key (re_...)
9. Navigate to https://resend.com/webhooks
10. Add webhook endpoint:
    - **URL**: Your webhook Edge Function URL
    - **Events**: email.delivered, email.bounced, email.complained

## Secrets Collected

| Secret | Where to Store |
|--------|---------------|
| `RESEND_API_KEY` | .env, Supabase Edge Function secrets |
| `RESEND_WEBHOOK_SECRET` | .env, Supabase Edge Function secrets |

## Verification

```bash
# Send test email
curl -X POST https://api.resend.com/emails \
  -H "Authorization: Bearer ${RESEND_API_KEY}" \
  -H "Content-Type: application/json" \
  -d '{
    "from": "noreply@yourdomain.com",
    "to": "your-email@example.com",
    "subject": "Setup Test",
    "text": "If you received this, Resend is working!"
  }'
```
