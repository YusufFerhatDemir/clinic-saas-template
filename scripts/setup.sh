#!/usr/bin/env bash
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Clinic SaaS Skeleton - Setup Script
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#
# Replaces all {{PLACEHOLDER}} values in the skeleton with real values.
#
# Usage:
#   ./scripts/setup.sh \
#     --clinic-name "My Clinic" \
#     --app-slug "myclinic" \
#     --app-url "https://app.myclinic.com" \
#     --staging-url "https://staging.myclinic.com" \
#     --github-owner "myorg" \
#     --github-repo "myclinic-portal"
#
# Or interactively:
#   ./scripts/setup.sh --interactive
#
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# ── Default values ──
CLINIC_NAME=""
APP_SLUG=""
APP_URL=""
STAGING_URL=""
GITHUB_OWNER=""
GITHUB_REPO=""
CF_PROJECT_NAME=""
NOTIFICATION_CHANNEL="webhook"
INTERACTIVE=false
DRY_RUN=false

# ── Parse arguments ──
while [[ $# -gt 0 ]]; do
  case $1 in
    --clinic-name)     CLINIC_NAME="$2"; shift 2 ;;
    --app-slug)        APP_SLUG="$2"; shift 2 ;;
    --app-url)         APP_URL="$2"; shift 2 ;;
    --staging-url)     STAGING_URL="$2"; shift 2 ;;
    --github-owner)    GITHUB_OWNER="$2"; shift 2 ;;
    --github-repo)     GITHUB_REPO="$2"; shift 2 ;;
    --cf-project)      CF_PROJECT_NAME="$2"; shift 2 ;;
    --notification)    NOTIFICATION_CHANNEL="$2"; shift 2 ;;
    --interactive)     INTERACTIVE=true; shift ;;
    --dry-run)         DRY_RUN=true; shift ;;
    --help|-h)
      echo "Usage: $0 [options]"
      echo ""
      echo "Options:"
      echo "  --clinic-name NAME      Clinic display name (e.g. 'My Clinic')"
      echo "  --app-slug SLUG         URL-safe slug (e.g. 'myclinic')"
      echo "  --app-url URL           Production URL (e.g. 'https://app.myclinic.com')"
      echo "  --staging-url URL       Staging URL (e.g. 'https://staging.myclinic.com')"
      echo "  --github-owner OWNER    GitHub org/user (e.g. 'myorg')"
      echo "  --github-repo REPO      GitHub repo name (e.g. 'myclinic-portal')"
      echo "  --cf-project NAME       Cloudflare Pages project name (defaults to app-slug)"
      echo "  --notification TYPE     Notification channel type (default: webhook)"
      echo "  --interactive           Prompt for values interactively"
      echo "  --dry-run               Show what would be replaced without making changes"
      echo "  --help                  Show this help"
      exit 0
      ;;
    *) echo "Unknown option: $1"; exit 1 ;;
  esac
done

# ── Interactive mode ──
if [ "$INTERACTIVE" = true ]; then
  echo "============================================="
  echo "  Clinic SaaS Skeleton Setup"
  echo "============================================="
  echo ""

  read -rp "Clinic name (e.g. 'My Clinic'): " CLINIC_NAME
  read -rp "App slug (e.g. 'myclinic'): " APP_SLUG
  read -rp "Production URL (e.g. 'https://app.myclinic.com'): " APP_URL
  read -rp "Staging URL (e.g. 'https://staging.myclinic.com'): " STAGING_URL
  read -rp "GitHub owner (e.g. 'myorg'): " GITHUB_OWNER
  read -rp "GitHub repo (e.g. 'myclinic-portal'): " GITHUB_REPO
  read -rp "Cloudflare Pages project [${APP_SLUG}]: " CF_PROJECT_NAME
  CF_PROJECT_NAME="${CF_PROJECT_NAME:-$APP_SLUG}"
fi

# ── Validate required fields ──
MISSING=()
[ -z "$CLINIC_NAME" ] && MISSING+=("--clinic-name")
[ -z "$APP_SLUG" ] && MISSING+=("--app-slug")
[ -z "$APP_URL" ] && MISSING+=("--app-url")
[ -z "$GITHUB_OWNER" ] && MISSING+=("--github-owner")
[ -z "$GITHUB_REPO" ] && MISSING+=("--github-repo")

if [ ${#MISSING[@]} -gt 0 ]; then
  echo "Error: Missing required options: ${MISSING[*]}"
  echo "Run '$0 --help' for usage or '$0 --interactive' for prompts."
  exit 1
fi

# ── Derive defaults ──
STAGING_URL="${STAGING_URL:-https://staging.${APP_URL#https://}}"
CF_PROJECT_NAME="${CF_PROJECT_NAME:-$APP_SLUG}"

# ── Replacement map ──
declare -A REPLACEMENTS=(
  ["{{CLINIC_NAME}}"]="$CLINIC_NAME"
  ["{{APP_SLUG}}"]="$APP_SLUG"
  ["{{APP_URL}}"]="$APP_URL"
  ["{{STAGING_URL}}"]="$STAGING_URL"
  ["{{GITHUB_OWNER}}"]="$GITHUB_OWNER"
  ["{{GITHUB_REPO}}"]="$GITHUB_REPO"
  ["{{CF_PROJECT_NAME}}"]="$CF_PROJECT_NAME"
  ["{{NOTIFICATION_CHANNEL}}"]="$NOTIFICATION_CHANNEL"
)

echo ""
echo "============================================="
echo "  Replacement Summary"
echo "============================================="
for key in "${!REPLACEMENTS[@]}"; do
  echo "  $key -> ${REPLACEMENTS[$key]}"
done
echo "============================================="
echo ""

if [ "$DRY_RUN" = true ]; then
  echo "[DRY RUN] No files will be modified."
  echo ""
fi

# ── Find all files with placeholders ──
FILES_MODIFIED=0

# Process all text files (skip node_modules, .git, binary files)
while IFS= read -r -d '' file; do
  CHANGED=false

  for placeholder in "${!REPLACEMENTS[@]}"; do
    if grep -q "$placeholder" "$file" 2>/dev/null; then
      CHANGED=true
      if [ "$DRY_RUN" = false ]; then
        # Use different sed syntax for macOS vs Linux
        if [[ "$OSTYPE" == "darwin"* ]]; then
          sed -i '' "s|${placeholder}|${REPLACEMENTS[$placeholder]}|g" "$file"
        else
          sed -i "s|${placeholder}|${REPLACEMENTS[$placeholder]}|g" "$file"
        fi
      fi
    fi
  done

  if [ "$CHANGED" = true ]; then
    echo "  Modified: ${file#$PROJECT_ROOT/}"
    ((FILES_MODIFIED++))
  fi
done < <(find "$PROJECT_ROOT" \
  -type f \
  -not -path "*/node_modules/*" \
  -not -path "*/.git/*" \
  -not -path "*/dist/*" \
  -not -path "*/build/*" \
  -not -name "*.png" \
  -not -name "*.jpg" \
  -not -name "*.ico" \
  -not -name "*.woff2" \
  -not -name "setup.sh" \
  -print0)

echo ""
echo "============================================="
if [ "$DRY_RUN" = true ]; then
  echo "  [DRY RUN] Would modify $FILES_MODIFIED files"
else
  echo "  Done! Modified $FILES_MODIFIED files"
  echo ""
  echo "  Next steps:"
  echo "  1. Copy .env.example to .env and fill in secrets"
  echo "  2. Run: npm install"
  echo "  3. Run: npm run dev"
  echo "  4. Run: ./scripts/sync-github-secrets.sh --dry-run"
fi
echo "============================================="
