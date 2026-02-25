# Setup Guides

Step-by-step guides for setting up all third-party services required by the {{CLINIC_NAME}} platform. Each guide includes CLI commands and interactive browser steps that Claude Code can walk you through using Playwright MCP.

## Prerequisites

- Node.js 22+
- GitHub CLI (`gh`) authenticated
- Claude Code with Playwright MCP configured

## Guide Order (Recommended)

| # | Guide | Service | Time |
|---|-------|---------|------|
| 01 | [Supabase Project](./01-supabase-project.md) | Database + Auth + Storage | 5 min |
| 02 | [GitHub Repo Setup](./02-github-repo-setup.md) | Repository + Secrets + Branch Protection | 5 min |
| 03 | [Sentry Setup](./03-sentry-setup.md) | Error Tracking + Alerts | 5 min |
| 04 | [Stripe Setup](./04-stripe-setup.md) | Payments + Webhooks | 10 min |
| 05 | [Resend Setup](./05-resend-setup.md) | Transactional Email | 5 min |
| 06 | [Twilio Setup](./06-twilio-setup.md) | SMS + Phone Auth | 10 min |
| 07 | [Upstash Redis Setup](./07-upstash-redis-setup.md) | Rate Limiting Cache | 3 min |
| 08 | [GitHub Project Board](./08-github-project-board.md) | Issue Tracking | 5 min |
| 09 | [Sentry-GitHub Integration](./09-sentry-github-integration.md) | Bidirectional Sync | 5 min |
| 10 | [Supabase Auth Hooks](./10-supabase-auth-hooks.md) | Custom Auth Flows | 5 min |
| 11 | [Cloudflare Pages Setup](./11-cloudflare-pages-setup.md) | Hosting + CDN | 5 min |
| 12 | [OAuth Providers Setup](./12-oauth-providers-setup.md) | Google + Apple Sign-In | 15 min |
| 13 | [Daily.co Video Setup](./13-dailyco-setup.md) | Video Consultations | 5 min |
| 14 | [Google Calendar API Setup](./14-google-calendar-api-setup.md) | Calendar Sync | 10 min |

## Secrets Summary

After completing all guides, you should have these secrets configured:

### .env (Local Development)
```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
VITE_STRIPE_PUBLISHABLE_KEY=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
VITE_SENTRY_DSN=
SENTRY_AUTH_TOKEN=
RESEND_API_KEY=
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
CLOUDFLARE_API_TOKEN=
CLOUDFLARE_ACCOUNT_ID=
VITE_DAILY_API_KEY=
DAILY_API_KEY=
GOOGLE_CALENDAR_CLIENT_ID=
GOOGLE_CALENDAR_CLIENT_SECRET=
```

### GitHub Actions Secrets
Run `./scripts/sync-github-secrets.sh` to sync .env values to GitHub Secrets.

## Using with Claude Code

Each guide has an "Interactive Steps (Playwright MCP)" section. When you run these guides with Claude Code, it will use Playwright MCP tools to navigate the browser, fill forms, and capture credentials for you. Simply tell Claude: "Help me set up [service name] following the setup guide."
