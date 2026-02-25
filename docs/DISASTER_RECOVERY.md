# Disaster Recovery Plan — {{CLINIC_NAME}}

## Backup Strategy

### Database (Supabase)
- **Automatic**: Supabase daily backups (Pro plan: point-in-time recovery)
- **Manual**: `pg_dump` via Management API for on-demand backups

### Storage
- **Automatic**: Supabase Storage replication
- **Manual**: Periodic download of critical files

### Code
- **Git**: Full history on GitHub
- **CI/CD**: Workflows reproduce build from any commit

## Recovery Procedures

### 1. Database Recovery
```bash
# Point-in-time recovery (Pro plan)
# Supabase Dashboard → Settings → Database → Backups

# Manual restore
supabase db push  # Re-apply all migrations
```

### 2. Edge Functions Recovery
```bash
# Redeploy all functions
supabase functions deploy

# Restore secrets
supabase secrets set KEY=VALUE
```

### 3. Frontend Recovery
```bash
# Redeploy from latest commit
git push origin main  # Triggers CI/CD → Cloudflare Pages
```

### 4. Secret Recovery
- GitHub Secrets: Re-set via `gh secret set`
- Supabase Secrets: Re-set via `supabase secrets set`
- Local .env: Regenerate from service dashboards

## Monitoring

- **Sentry**: Real-time error tracking
- **Cloudflare**: Edge analytics
- **Supabase**: Database metrics
- **GitHub Actions**: CI/CD status

## Contact Information

| Role | Contact |
|------|---------|
| Tech Lead | {{SUPPORT_EMAIL}} |
| Supabase Support | support@supabase.io |
| Cloudflare Support | support@cloudflare.com |

## RTO / RPO

| Component | RTO | RPO |
|-----------|-----|-----|
| Frontend | < 5 min (redeploy) | 0 (git) |
| Database | < 30 min | < 24h (daily backup) |
| Edge Functions | < 10 min (redeploy) | 0 (git) |
| Secrets | < 30 min | Manual recovery |
