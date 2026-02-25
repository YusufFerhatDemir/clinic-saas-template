# Sentry Setup

## Prerequisites
- Sentry account (free tier: 5K errors/month)

## Automatic Steps (CLI)

```bash
# Install Sentry CLI
npm install -g @sentry/cli

# Login
sentry-cli login
```

## Interactive Steps (Playwright MCP)

Claude will guide you through these steps in the browser:

1. Navigate to https://sentry.io (or https://de.sentry.io for EU)
2. Create a new organization (or use existing)
3. Create a new project:
   - **Platform**: React
   - **Project name**: {{APP_SLUG}}
4. Copy the **DSN** from the project settings (looks like `https://xxx@o123.ingest.sentry.io/456`)
5. Go to Settings > Developer Settings > Auth Tokens
6. Create a new auth token with scopes:
   - `project:read`
   - `project:write`
   - `org:read`
   - `event:read`
7. Copy the auth token
8. Go to Settings > Projects > {{APP_SLUG}} > Alerts
9. Create alert rules:
   - **Error spike**: When errors exceed 10/hour
   - **New issue**: When a new issue is first seen

## Secrets Collected

| Secret | Where to Store |
|--------|---------------|
| `VITE_SENTRY_DSN` | .env, GitHub Secrets |
| `SENTRY_AUTH_TOKEN` | .env, GitHub Secrets |
| `SENTRY_ORG` | .env |
| `SENTRY_PROJECT` | .env |

## Verification

```bash
# Test DSN connectivity
sentry-cli send-event -m "Test event from setup"

# Check project exists
sentry-cli projects list
```
