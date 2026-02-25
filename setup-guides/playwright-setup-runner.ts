/**
 * Playwright MCP Setup Runner - Reference Documentation
 *
 * This file documents how Claude Code uses Playwright MCP tools to automate
 * service setup. It is NOT meant to be executed directly -- it serves as a
 * reference for the Playwright MCP workflow patterns used in the setup guides.
 *
 * When a user asks Claude Code to "help set up [service]", Claude will:
 * 1. Read the corresponding setup guide
 * 2. Execute CLI steps automatically via Bash tool
 * 3. Use Playwright MCP for interactive browser steps
 * 4. Collect and store secrets in .env file
 *
 * Playwright MCP Tools Used:
 * - browser_navigate: Open URLs
 * - browser_snapshot: Get page state (accessibility tree)
 * - browser_click: Click buttons/links by ref
 * - browser_fill_form: Fill input fields
 * - browser_type: Type text into focused elements
 * - browser_press_key: Press keyboard shortcuts
 * - browser_take_screenshot: Visual verification
 * - browser_wait_for: Wait for elements/navigation
 */

// ════════════════════════════════════════════════
// Example: Supabase Project Setup Flow
// ════════════════════════════════════════════════

/**
 * Step 1: Navigate to Supabase dashboard
 * Tool: browser_navigate
 * URL: https://supabase.com/dashboard
 *
 * Step 2: Take snapshot to find UI elements
 * Tool: browser_snapshot
 * Result: Returns accessibility tree with element refs
 *
 * Step 3: Click "New Project" button
 * Tool: browser_click
 * Ref: <ref from snapshot>
 *
 * Step 4: Fill project details
 * Tool: browser_fill_form
 * Fields: { name: "{{CLINIC_NAME}}", region: "eu-west-1" }
 *
 * Step 5: Wait for project provisioning
 * Tool: browser_wait_for
 * Condition: text "Your project is ready"
 *
 * Step 6: Navigate to API settings
 * Tool: browser_navigate
 * URL: https://supabase.com/dashboard/project/xxx/settings/api
 *
 * Step 7: Take screenshot for visual verification
 * Tool: browser_take_screenshot
 *
 * Step 8: Extract API keys from page
 * Tool: browser_snapshot
 * Parse: Extract URL, anon key, service role key from the snapshot
 */

// ════════════════════════════════════════════════
// Example: Stripe Webhook Setup Flow
// ════════════════════════════════════════════════

/**
 * Step 1: Navigate to Stripe webhooks
 * Tool: browser_navigate
 * URL: https://dashboard.stripe.com/test/webhooks/create
 *
 * Step 2: Fill endpoint URL
 * Tool: browser_fill_form
 * Fields: { endpoint_url: "{{APP_URL}}/api/stripe-webhook" }
 *
 * Step 3: Select events
 * Tool: browser_click (multiple times)
 * Refs: Click checkboxes for each event type
 *
 * Step 4: Click "Add endpoint"
 * Tool: browser_click
 *
 * Step 5: Copy webhook signing secret
 * Tool: browser_snapshot
 * Parse: Extract whsec_... from the page
 */

// ════════════════════════════════════════════════
// Secret Collection Pattern
// ════════════════════════════════════════════════

/**
 * After collecting secrets from browser steps, Claude Code will:
 *
 * 1. Read current .env file
 * 2. Append or update the secret values
 * 3. Confirm with the user before writing
 *
 * Example flow:
 * - Collect VITE_SUPABASE_URL from Supabase dashboard
 * - Collect VITE_SUPABASE_ANON_KEY from Supabase dashboard
 * - Read .env.example for reference
 * - Write values to .env
 * - Optionally run sync-github-secrets.sh
 */

// ════════════════════════════════════════════════
// Error Handling Patterns
// ════════════════════════════════════════════════

/**
 * If a browser step fails:
 * 1. Take a screenshot for debugging
 * 2. Try alternative selectors or navigation
 * 3. Ask the user for help if stuck (e.g., 2FA, CAPTCHA)
 *
 * Common issues:
 * - 2FA required: Pause and ask user to complete
 * - CAPTCHA: Pause and ask user to solve
 * - Session expired: Re-navigate and retry
 * - Element not found: Take screenshot, try alternative ref
 */

export type SetupGuide = {
  service: string;
  guideFile: string;
  cliSteps: string[];
  browserSteps: BrowserStep[];
  secrets: SecretDefinition[];
};

type BrowserStep = {
  description: string;
  tool: "navigate" | "snapshot" | "click" | "fill" | "type" | "screenshot" | "wait";
  params: Record<string, string>;
};

type SecretDefinition = {
  key: string;
  destinations: ("env" | "github_actions" | "github_dependabot" | "supabase_secrets")[];
  sensitive: boolean;
};

// This type definition serves as documentation for the setup guide structure.
// Claude Code reads the markdown guides and follows them step by step,
// using the patterns documented above.
