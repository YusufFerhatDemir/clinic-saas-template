# Sentry-GitHub Integration

## Prerequisites
- Sentry project created (see guide 03)
- GitHub repository created (see guide 02)

## Automatic Steps (CLI)

```bash
# No CLI automation available -- must be done through web UI
# After setup, verify with:
sentry-cli repos list
```

## Interactive Steps (Playwright MCP)

Claude will guide you through these steps in the browser:

### Part 1: GitHub App Installation

1. Navigate to Sentry > Settings > Integrations
2. Find "GitHub" integration and click "Install"
3. Select your GitHub organization/account
4. Grant access to the {{GITHUB_REPO}} repository
5. Confirm installation

### Part 2: Link Repository

1. In Sentry, go to Settings > Integrations > GitHub
2. Click "Add Repository"
3. Select {{GITHUB_OWNER}}/{{GITHUB_REPO}}
4. Verify the repository appears in the list

### Part 3: Configure Commit Tracking

1. In Sentry project settings, go to General > Source Code Management
2. Ensure "GitHub" is listed as a source code provider
3. This enables:
   - Commit authors shown on issues
   - Suspect commits for new errors
   - Stack trace links to GitHub source

### Part 4: Set Up Alerts (Optional)

1. Go to Sentry > Alerts > Create Alert Rule
2. Create a rule for GitHub issue creation:
   - **When**: A new issue is first seen
   - **Then**: Create a GitHub issue in {{GITHUB_OWNER}}/{{GITHUB_REPO}}
   - **Labels**: `bug`, `sentry`
3. Create a Slack/webhook alert for critical errors (optional)

## Secrets Collected

No additional secrets needed -- integration uses OAuth.

## Verification

```bash
# Check Sentry can see commits
sentry-cli repos list

# Trigger a test error in the app and verify:
# 1. Sentry captures the error
# 2. Suspect commits are shown
# 3. Source code context is available
```
