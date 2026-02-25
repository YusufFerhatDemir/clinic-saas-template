# GitHub Repository Setup

## Prerequisites
- GitHub account with organization or personal account
- `gh` CLI authenticated (`gh auth login`)

## Automatic Steps (CLI)

```bash
# Create repository (private)
gh repo create {{GITHUB_OWNER}}/{{GITHUB_REPO}} --private --source=. --remote=origin --push

# Set branch protection for main
gh api repos/{{GITHUB_OWNER}}/{{GITHUB_REPO}}/branches/main/protection \
  -X PUT \
  -f required_status_checks='{"strict":true,"contexts":["Gate Check"]}' \
  -f enforce_admins=true \
  -f required_pull_request_reviews='{"required_approving_review_count":1}' \
  -f restrictions=null

# Create develop branch
git checkout -b develop
git push -u origin develop

# Sync secrets from .env
./scripts/sync-github-secrets.sh
```

## Interactive Steps (Playwright MCP)

Claude will guide you through these steps in the browser:

1. Navigate to your repo Settings > Branches
2. Add branch protection rule for `main`:
   - Require pull request before merging (1 approval)
   - Require status checks: "Gate Check", "Lint & Type Check", "Unit Tests"
   - Require branches to be up to date
3. Add branch protection rule for `develop`:
   - Require status checks: "Lint & Type Check", "Unit Tests"
4. Navigate to Settings > Secrets and variables > Actions
5. Verify all secrets are set (from sync-github-secrets.sh)
6. Navigate to Settings > Secrets and variables > Dependabot
7. Verify Dependabot secrets are set

## Secrets Collected

| Secret | Where to Store |
|--------|---------------|
| `GITHUB_TOKEN` | Auto-provided by GitHub Actions |

## Verification

```bash
# Check repo exists
gh repo view {{GITHUB_OWNER}}/{{GITHUB_REPO}}

# List secrets (names only)
gh secret list

# Check branch protection
gh api repos/{{GITHUB_OWNER}}/{{GITHUB_REPO}}/branches/main/protection --jq '.required_status_checks'
```
