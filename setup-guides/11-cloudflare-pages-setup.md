# Cloudflare Pages Setup

## Prerequisites
- Cloudflare account (free tier includes Pages)

## Automatic Steps (CLI)

```bash
# Install Wrangler CLI
npm install -g wrangler

# Login
wrangler login

# Create Pages project (production)
wrangler pages project create {{CF_PROJECT_NAME}}

# Create Pages project (staging)
wrangler pages project create {{CF_PROJECT_NAME}}-staging

# Get Account ID
wrangler whoami
```

## Interactive Steps (Playwright MCP)

Claude will guide you through these steps in the browser:

1. Navigate to https://dash.cloudflare.com
2. Select your account
3. Go to Workers & Pages > Create application > Pages
4. Choose "Direct Upload" (CI/CD handles builds)
5. Create production project:
   - **Project name**: {{CF_PROJECT_NAME}}
   - Upload a placeholder (any HTML file)
6. After creation, go to project Settings:
   - **Production branch**: main
   - **Build settings**: None (CI handles builds)
7. Set up custom domain (optional):
   - Go to Custom Domains tab
   - Add your production domain
   - Configure DNS (CNAME to xxx.pages.dev)
8. Repeat steps 4-7 for staging project:
   - **Project name**: {{CF_PROJECT_NAME}}-staging
   - Custom domain: staging subdomain
9. Go to Account > API Tokens
10. Create a new API token:
    - **Template**: Edit Cloudflare Workers
    - **Permissions**: Account > Cloudflare Pages > Edit
    - **Account**: Your account
11. Copy the API token
12. Get your Account ID from the dashboard URL or Overview page

## Secrets Collected

| Secret | Where to Store |
|--------|---------------|
| `CLOUDFLARE_API_TOKEN` | .env, GitHub Secrets |
| `CLOUDFLARE_ACCOUNT_ID` | .env, GitHub Secrets |

## Verification

```bash
# List Pages projects
wrangler pages project list

# Test deployment (manual)
npm run build
wrangler pages deploy build --project-name={{CF_PROJECT_NAME}}
```
