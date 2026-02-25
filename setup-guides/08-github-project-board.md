# GitHub Project Board Setup

## Prerequisites
- GitHub repository created (see guide 02)
- Repository admin access

## Automatic Steps (CLI)

```bash
# Create a GitHub Projects V2 board
gh project create --owner {{GITHUB_OWNER}} --title "{{CLINIC_NAME}} Development" --format board

# Note: Workflow automation must be configured in the web UI
```

## Interactive Steps (Playwright MCP)

Claude will guide you through these steps in the browser:

1. Navigate to https://github.com/orgs/{{GITHUB_OWNER}}/projects (or your user projects)
2. Click "New project"
3. Select "Board" template
4. Name it "{{CLINIC_NAME}} Development"
5. Configure columns (Status field):
   - **Backlog** - New issues land here
   - **In Progress** - Currently being worked on
   - **Review** - In code review / PR open
   - **Done** - Completed and merged
6. Add the project to your repository:
   - Go to repository Settings > General > Features
   - Enable "Projects"
   - Link the project board
7. Configure automations (Workflows tab in project):
   - When issue is opened -> set status to "Backlog"
   - When PR is opened -> set status to "Review"
   - When PR is merged -> set status to "Done"
   - When issue is closed -> set status to "Done"
8. Add custom fields (optional):
   - **Priority**: P0 (Critical), P1 (High), P2 (Medium), P3 (Low)
   - **Sprint**: Iteration field
   - **Estimate**: Number field (story points)

## Secrets Collected

No secrets needed -- uses existing GitHub authentication.

## Verification

```bash
# List projects
gh project list --owner {{GITHUB_OWNER}}

# View project items
gh project item-list PROJECT_NUMBER --owner {{GITHUB_OWNER}}
```
