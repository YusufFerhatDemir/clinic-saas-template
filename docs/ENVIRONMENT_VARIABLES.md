# Environment Variables — {{CLINIC_NAME}}

## Overview

Secrets are stored in 3 tiers:

| Tier | Location | Access |
|------|----------|--------|
| Local | `.env` | Development only |
| CI/CD | GitHub Secrets | GitHub Actions |
| Backend | Supabase Secrets | Edge Functions |

## Variable Reference

### Supabase
| Variable | Tier | Description |
|----------|------|-------------|
| `VITE_SUPABASE_URL` | Local + GitHub | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Local + GitHub | Supabase anon (public) key |
| `SUPABASE_SERVICE_ROLE_KEY` | Local + Supabase | Service role key (admin) |
| `SUPABASE_ACCESS_TOKEN` | GitHub | Management API token |
| `SUPABASE_PROJECT_REF` | GitHub | Project reference ID |

### Stripe
| Variable | Tier | Description |
|----------|------|-------------|
| `VITE_STRIPE_PUBLISHABLE_KEY` | Local + GitHub | Publishable key (frontend) |
| `STRIPE_SECRET_KEY` | Supabase | Secret key (backend only) |
| `STRIPE_WEBHOOK_SECRET` | Supabase | Webhook signature secret |

### Sentry
| Variable | Tier | Description |
|----------|------|-------------|
| `VITE_SENTRY_DSN` | Local + GitHub | Sentry DSN (frontend) |
| `SENTRY_WEBHOOK_SECRET` | Supabase | Webhook HMAC secret |

### Resend (Email)
| Variable | Tier | Description |
|----------|------|-------------|
| `RESEND_API_KEY` | Supabase | Resend API key |

### Twilio (SMS)
| Variable | Tier | Description |
|----------|------|-------------|
| `TWILIO_ACCOUNT_SID` | Supabase | Account SID |
| `TWILIO_AUTH_TOKEN` | Supabase | Auth token |
| `TWILIO_PHONE_NUMBER` | Supabase | Sender phone number |

### Daily.co (Video)
| Variable | Tier | Description |
|----------|------|-------------|
| `VITE_DAILY_API_KEY` | Local + GitHub | API key (frontend) |
| `DAILY_API_KEY` | Supabase | API key (backend) |

### Upstash Redis
| Variable | Tier | Description |
|----------|------|-------------|
| `UPSTASH_REDIS_REST_URL` | Supabase | Redis REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | Supabase | Redis REST token |

### Cloudflare
| Variable | Tier | Description |
|----------|------|-------------|
| `CLOUDFLARE_API_TOKEN` | GitHub | Pages deploy token |
| `CLOUDFLARE_ACCOUNT_ID` | GitHub | Account ID |

### WebAuthn / Passkey
| Variable | Tier | Description |
|----------|------|-------------|
| `JWT_SIGNING_SECRET` | Supabase | JWT signing key |
| `WEBAUTHN_RP_ID` | Supabase | Relying party ID (domain) |
| `WEBAUTHN_ORIGINS` | Supabase | Allowed origins |

### Internal
| Variable | Tier | Description |
|----------|------|-------------|
| `INTERNAL_API_KEY` | Supabase | Edge function inter-communication |

### E2E Testing
| Variable | Tier | Description |
|----------|------|-------------|
| `E2E_TEST_*_EMAIL` | Local + GitHub | Test user emails |
| `E2E_TEST_*_PASSWORD` | Local + GitHub | Test user passwords |

## Sync Commands

```bash
# Local → GitHub Secrets
./scripts/sync-github-secrets.sh

# Set Supabase Secrets
supabase secrets set KEY=VALUE

# List Supabase Secrets
supabase secrets list
```
