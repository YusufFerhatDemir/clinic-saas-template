# Supabase Project Setup

## Prerequisites
- Supabase account (free tier works)

## Automatic Steps (CLI)

```bash
# Install Supabase CLI (if not installed)
npm install -g supabase

# Login to Supabase
supabase login

# Link to your project (after creating it in the dashboard)
supabase link --project-ref YOUR_PROJECT_REF
```

## Interactive Steps (Playwright MCP)

Claude will guide you through these steps in the browser:

1. Navigate to https://supabase.com/dashboard
2. Click "New Project"
3. Select your organization
4. Fill in project details:
   - **Name**: {{CLINIC_NAME}}
   - **Database Password**: Generate a strong password (save it!)
   - **Region**: Choose closest to your users
5. Wait for project to be provisioned (~2 minutes)
6. Go to Settings > API
7. Copy the following values:
   - **Project URL** (e.g. `https://xxx.supabase.co`)
   - **anon public key** (starts with `eyJ...`)
   - **service_role key** (starts with `eyJ...` -- keep secret!)
8. Go to Settings > General
9. Copy the **Reference ID** (e.g. `abcdefghijklmnop`)

## Secrets Collected

| Secret | Where to Store |
|--------|---------------|
| `VITE_SUPABASE_URL` | .env, GitHub Secrets |
| `VITE_SUPABASE_ANON_KEY` | .env, GitHub Secrets |
| `SUPABASE_SERVICE_ROLE_KEY` | .env only (never expose to client) |
| `SUPABASE_PROJECT_REF` | .env |
| `SUPABASE_DB_PASSWORD` | .env (for migrations) |

## Verification

```bash
# Test connection
curl -s "${VITE_SUPABASE_URL}/rest/v1/" \
  -H "apikey: ${VITE_SUPABASE_ANON_KEY}" \
  -H "Authorization: Bearer ${VITE_SUPABASE_ANON_KEY}" | head -c 100

# Run migrations
supabase db push
```
