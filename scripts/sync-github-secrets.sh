#!/usr/bin/env bash
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Sync GitHub Secrets: Repository + Dependabot
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#
# Usage:
#   ./scripts/sync-github-secrets.sh              # Sync all secrets
#   ./scripts/sync-github-secrets.sh --dry-run    # Show what would be set
#   ./scripts/sync-github-secrets.sh --dependabot  # Only set Dependabot secrets
#   ./scripts/sync-github-secrets.sh --actions     # Only set repository secrets
#
# Reads values from .env file and sets them for both
# GitHub Actions (repository) and Dependabot apps.
#
# Prerequisites:
#   - gh CLI authenticated (gh auth status)
#   - .env file exists in project root
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="$PROJECT_ROOT/.env"

# ── Secrets to sync (shared between repo and Dependabot) ──
# These are the secrets needed by CI workflows
SHARED_SECRETS=(
  # E2E Test Credentials
  "E2E_TEST_PATIENT_EMAIL"
  "E2E_TEST_PATIENT_PASSWORD"
  "E2E_TEST_DOCTOR_EMAIL"
  "E2E_TEST_DOCTOR_PASSWORD"
  "E2E_TEST_ADMIN_EMAIL"
  "E2E_TEST_ADMIN_PASSWORD"
  # Build Secrets
  "VITE_SUPABASE_URL"
  "VITE_SUPABASE_ANON_KEY"
  "VITE_STRIPE_PUBLISHABLE_KEY"
  "VITE_SENTRY_DSN"
  # Deploy Secrets
  "CLOUDFLARE_API_TOKEN"
  "CLOUDFLARE_ACCOUNT_ID"
)

# ── Secrets with CI-specific overrides ──
# These differ from .env (development) values
# Format: "KEY=VALUE" pairs
CI_OVERRIDES=(
  "VITE_APP_URL={{APP_URL}}"
  "VITE_APP_ENV=production"
)

# ── Parse arguments ──
DRY_RUN=false
TARGET="both"  # both, dependabot, actions

for arg in "$@"; do
  case $arg in
    --dry-run)    DRY_RUN=true ;;
    --dependabot) TARGET="dependabot" ;;
    --actions)    TARGET="actions" ;;
    --help|-h)
      echo "Usage: $0 [--dry-run] [--dependabot|--actions]"
      echo ""
      echo "Options:"
      echo "  --dry-run      Show what would be set without making changes"
      echo "  --dependabot   Only set Dependabot secrets"
      echo "  --actions      Only set repository (Actions) secrets"
      echo "  (default)      Set both repository and Dependabot secrets"
      exit 0
      ;;
    *) echo "Unknown option: $arg"; exit 1 ;;
  esac
done

# ── Validate prerequisites ──
if ! command -v gh &>/dev/null; then
  echo "Error: gh CLI not found. Install from https://cli.github.com/"
  exit 1
fi

if ! gh auth status &>/dev/null 2>&1; then
  echo "Error: gh CLI not authenticated. Run: gh auth login"
  exit 1
fi

if [ ! -f "$ENV_FILE" ]; then
  echo "Error: .env file not found at $ENV_FILE"
  exit 1
fi

# ── Read value from .env file ──
read_env_value() {
  local key="$1"
  local value
  value=$(grep "^${key}=" "$ENV_FILE" | head -1 | cut -d'=' -f2-)
  echo "$value"
}

# ── Set a secret for the specified app ──
set_secret() {
  local key="$1"
  local value="$2"
  local app="$3"  # "actions" or "dependabot"

  if [ "$DRY_RUN" = true ]; then
    local masked="${value:0:4}***"
    echo "  [DRY RUN] gh secret set $key --app $app (value: $masked)"
    return 0
  fi

  if echo "$value" | gh secret set "$key" --app "$app" 2>/dev/null; then
    echo "  OK: $key -> $app"
  else
    echo "  FAIL: $key -> $app"
    return 1
  fi
}

# ── Main sync ──
echo "============================================="
echo "  GitHub Secrets Sync"
echo "  Target: $TARGET | Dry run: $DRY_RUN"
echo "============================================="
echo ""

SUCCESS=0
FAILED=0

# Sync shared secrets (from .env)
echo "-- Shared Secrets (from .env) --"
for key in "${SHARED_SECRETS[@]}"; do
  value=$(read_env_value "$key")
  if [ -z "$value" ]; then
    echo "  SKIP: $key not found in .env"
    continue
  fi

  if [ "$TARGET" = "both" ] || [ "$TARGET" = "actions" ]; then
    if set_secret "$key" "$value" "actions"; then
      ((SUCCESS++))
    else
      ((FAILED++))
    fi
  fi

  if [ "$TARGET" = "both" ] || [ "$TARGET" = "dependabot" ]; then
    if set_secret "$key" "$value" "dependabot"; then
      ((SUCCESS++))
    else
      ((FAILED++))
    fi
  fi
done

# Sync CI-override secrets
echo ""
echo "-- CI Override Secrets --"
for entry in "${CI_OVERRIDES[@]}"; do
  key="${entry%%=*}"
  value="${entry#*=}"

  if [ "$TARGET" = "both" ] || [ "$TARGET" = "actions" ]; then
    if set_secret "$key" "$value" "actions"; then
      ((SUCCESS++))
    else
      ((FAILED++))
    fi
  fi

  if [ "$TARGET" = "both" ] || [ "$TARGET" = "dependabot" ]; then
    if set_secret "$key" "$value" "dependabot"; then
      ((SUCCESS++))
    else
      ((FAILED++))
    fi
  fi
done

echo ""
echo "============================================="
echo "  Done: $SUCCESS set, $FAILED failed"
echo "============================================="
