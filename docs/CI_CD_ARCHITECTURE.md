# CI/CD Architecture — {{CLINIC_NAME}}

## 5-Layer Pipeline

```
Layer 0: Local Quality Gate (.husky/pre-push)
  └── typecheck + lint + changed-file unit tests

Layer 1: Feature Branch CI (ci-feature.yml)
  └── Trigger: push to feature/*
  └── lint + typecheck + unit tests

Layer 2: Develop PR Gate (pr-develop.yml)
  └── Trigger: PR to develop
  └── Full test suite + build check

Layer 3: Main PR Gate (pr-main-gate.yml)
  └── Trigger: PR to main
  └── Matrix testing + security scan

Layer 4: Deploy (ci.yml)
  └── Trigger: push to develop/main
  └── Build → Deploy → Health Check → Notify
```

## Branch Strategy

```
feature/* ──PR──► develop ──PR──► main
               │                │
               ▼                ▼
           staging          production
```

## Deploy Environments

| Branch | Environment | URL | Platform |
|--------|------------|-----|----------|
| develop | staging | {{STAGING_URL}} | Cloudflare Pages |
| main | production | {{APP_URL}} | Cloudflare Pages |
| feature/* | preview | auto-generated | Cloudflare Pages |

## Concurrency

- Feature/PR jobs: `cancel-in-progress: true` (save CI minutes)
- Deploy jobs: `cancel-in-progress: false` (never interrupt deploys)

## Secrets Required

See [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md) for full list.

## Health Check

Post-deploy health check: 5 retries × 10s delay

```bash
curl -s -o /dev/null -w "%{http_code}" {{APP_URL}}
```
