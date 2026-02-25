/**
 * Sentry Webhook Edge Function
 *
 * Handles Sentry webhook events for bi-directional GitHub integration:
 * - Service Hook: event.created / event.alert
 * - Internal Integration: issue.created / issue.resolved
 *
 * Filter: Only processes unhandled errors with level 'fatal' or 'error'
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { verifySentrySignature } from "../_shared/hmac.ts";
import {
  createGitHubIssue,
  addToGitHubProject,
  closeGitHubIssue,
  addIssueComment,
  GITHUB_OWNER,
  GITHUB_REPO,
} from "../_shared/github.ts";

// Environment variables
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SENTRY_WEBHOOK_SECRET = Deno.env.get("SENTRY_WEBHOOK_SECRET")!;
const SENTRY_AUTH_TOKEN = Deno.env.get("SENTRY_AUTH_TOKEN")!;
const GITHUB_PAT = Deno.env.get("GITHUB_PAT")!;

// Sentry config — update to match your Sentry region
// US: "https://sentry.io/api/0"
// EU: "https://de.sentry.io/api/0"
const SENTRY_API_BASE = Deno.env.get("SENTRY_API_BASE") || "https://sentry.io/api/0";

// Sentry organization slug — used for building issue URLs
const SENTRY_ORG_SLUG = Deno.env.get("SENTRY_ORG_SLUG") || "{{SENTRY_ORG_SLUG}}";

// Normalized issue structure
interface NormalizedIssue {
  id: string;
  shortId: string;
  title: string;
  culprit: string;
  level: string;
  platform: string;
  firstSeen: string;
  lastSeen: string;
  count: number;
  userCount: number;
  isUnhandled: boolean;
  metadata: {
    type?: string;
    value?: string;
    filename?: string;
    function?: string;
  };
  project: {
    id: string;
    name: string;
    slug: string;
  };
}

// Service Hook payload (event.created)
interface ServiceHookPayload {
  id: string;
  project: string;
  project_name: string;
  project_slug: string;
  message: string;
  culprit: string;
  url: string;
  level: string;
  datetime: string;
  event: {
    event_id: string;
    level: string;
    message?: string;
    culprit?: string;
    platform: string;
    datetime: string;
    tags: Array<[string, string]>;
    extra?: Record<string, unknown>;
    exception?: {
      values: Array<{
        type: string;
        value: string;
        stacktrace?: {
          frames: Array<{
            filename: string;
            function: string;
            lineno: number;
          }>;
        };
      }>;
    };
    contexts?: Record<string, unknown>;
    request?: {
      url: string;
      method: string;
    };
    environment?: string;
    release?: string;
    _ref?: number;
    _ref_version?: number;
    title?: string;
    type?: string;
    metadata?: {
      type?: string;
      value?: string;
      filename?: string;
      function?: string;
    };
  };
  triggering_rules?: string[];
}

// Internal Integration payload (issue.created/resolved)
interface InternalIntegrationPayload {
  action: string;
  data: {
    issue: NormalizedIssue;
  };
  installation?: {
    uuid: string;
  };
}

/**
 * Fetch issue details from Sentry API
 */
async function fetchIssueFromSentry(
  issueId: string,
): Promise<NormalizedIssue | null> {
  try {
    const response = await fetch(`${SENTRY_API_BASE}/issues/${issueId}/`, {
      headers: {
        Authorization: `Bearer ${SENTRY_AUTH_TOKEN}`,
      },
    });

    if (!response.ok) {
      console.error("Failed to fetch issue from Sentry:", response.status);
      return null;
    }

    const data = await response.json();
    return data as NormalizedIssue;
  } catch (error) {
    console.error("Error fetching issue from Sentry:", error);
    return null;
  }
}

/**
 * Normalize service hook payload to our standard issue format
 */
function normalizeServiceHookPayload(
  payload: ServiceHookPayload,
): Partial<NormalizedIssue> {
  const event = payload.event;
  const exception = event.exception?.values?.[0];

  return {
    title: payload.message || event.title || exception?.type || "Unknown Error",
    culprit: payload.culprit || event.culprit || "",
    level: payload.level || event.level,
    platform: event.platform,
    firstSeen: payload.datetime,
    lastSeen: payload.datetime,
    count: 1,
    userCount: 1,
    isUnhandled: true,
    metadata: {
      type: exception?.type || event.metadata?.type,
      value: exception?.value || event.metadata?.value,
      filename:
        exception?.stacktrace?.frames?.[0]?.filename ||
        event.metadata?.filename,
      function:
        exception?.stacktrace?.frames?.[0]?.function ||
        event.metadata?.function,
    },
    project: {
      id: payload.project,
      name: payload.project_name,
      slug: payload.project_slug,
    },
  };
}

/**
 * Check if issue already exists in our mapping table
 */
async function isIssueDuplicate(
  supabase: ReturnType<typeof createClient>,
  sentryShortId: string,
): Promise<{
  isDuplicate: boolean;
  existingIssue?: { github_issue_number: number };
}> {
  const { data, error } = await supabase
    .from("sentry_github_issues")
    .select("github_issue_number")
    .eq("sentry_short_id", sentryShortId)
    .maybeSingle();

  if (error) {
    console.error("Error checking duplicate:", error);
    return { isDuplicate: false };
  }

  return {
    isDuplicate: !!data,
    existingIssue: data || undefined,
  };
}

/**
 * Build Sentry issue body and title, then create via shared GitHub module
 */
async function createSentryGitHubIssue(
  issue: NormalizedIssue,
  sentryUrl: string,
): Promise<{ number: number; url: string; nodeId: string } | null> {
  const severityLabel =
    issue.level === "fatal" ? "severity-critical" : "severity-high";

  const body = `## Error from Sentry

### Error Details
- **Type:** ${issue.metadata.type || "Unknown"}
- **Message:** ${issue.title}
- **File:** ${issue.metadata.filename || "Unknown"}
- **Culprit:** \`${issue.culprit}\`

### Impact
- **Affected Users:** ${issue.userCount}
- **Event Count:** ${issue.count}
- **First Seen:** ${new Date(issue.firstSeen).toLocaleString()}
- **Last Seen:** ${new Date(issue.lastSeen).toLocaleString()}

### Sentry Link
[View in Sentry](${sentryUrl})

---
*Auto-created from Sentry. ID: ${issue.shortId}*`;

  const title = `[Sentry ${issue.shortId}] ${issue.title.slice(0, 100)}`;

  return await createGitHubIssue({
    pat: GITHUB_PAT,
    title,
    body,
    labels: ["sentry", severityLabel, "unhandled"],
  });
}

/**
 * Close GitHub issue when Sentry issue is resolved
 */
async function closeSentryGitHubIssue(
  supabase: ReturnType<typeof createClient>,
  sentryShortId: string,
): Promise<boolean> {
  const { data: mapping, error } = await supabase
    .from("sentry_github_issues")
    .select("github_issue_number, resolved_at")
    .eq("sentry_short_id", sentryShortId)
    .maybeSingle();

  if (error || !mapping) {
    console.warn(`No GitHub issue found for Sentry ${sentryShortId}`);
    return false;
  }

  if (mapping.resolved_at) {
    console.log(`Issue ${sentryShortId} already resolved, skipping`);
    return true;
  }

  const closed = await closeGitHubIssue(
    GITHUB_PAT,
    mapping.github_issue_number,
    "This issue was resolved in Sentry and has been automatically closed.",
  );

  if (!closed) {
    return false;
  }

  await supabase
    .from("sentry_github_issues")
    .update({
      resolved_at: new Date().toISOString(),
      resolved_by: "sentry",
    })
    .eq("sentry_short_id", sentryShortId);

  console.log(
    `Closed GitHub issue #${mapping.github_issue_number} from Sentry resolution`,
  );
  return true;
}

/**
 * Store mapping in database
 */
async function storeMapping(
  supabase: ReturnType<typeof createClient>,
  issue: NormalizedIssue,
  githubIssueNumber: number,
  githubIssueUrl: string,
  projectItemId: string | null,
): Promise<void> {
  const { error } = await supabase.from("sentry_github_issues").insert({
    sentry_short_id: issue.shortId,
    sentry_issue_id: issue.id,
    sentry_project_slug: issue.project.slug,
    github_issue_number: githubIssueNumber,
    github_issue_url: githubIssueUrl,
    github_project_item_id: projectItemId,
    level: issue.level,
    platform: issue.platform,
    title: issue.title,
    culprit: issue.culprit,
    user_count: issue.userCount,
    event_count: issue.count,
    is_unhandled: issue.isUnhandled,
    first_seen_at: issue.firstSeen,
    last_seen_at: issue.lastSeen,
  });

  if (error) {
    console.error("Error storing mapping:", error);
  }
}

/**
 * Handle service hook event.created
 */
async function handleServiceHookEvent(
  supabase: ReturnType<typeof createClient>,
  payload: ServiceHookPayload,
): Promise<{ success: boolean; message: string }> {
  if (payload.level !== "fatal" && payload.level !== "error") {
    return { success: true, message: `Skipped: Level is ${payload.level}` };
  }

  const urlMatch = payload.url.match(/\/issues\/(\d+)\//);
  if (!urlMatch) {
    console.error("Could not extract issue ID from URL:", payload.url);
    return { success: false, message: "Could not extract issue ID" };
  }

  const issueId = urlMatch[1];

  const issue = await fetchIssueFromSentry(issueId);
  if (!issue) {
    return { success: false, message: "Failed to fetch issue details" };
  }

  if (!issue.isUnhandled) {
    return { success: true, message: "Skipped: Handled error" };
  }

  const { isDuplicate, existingIssue } = await isIssueDuplicate(
    supabase,
    issue.shortId,
  );
  if (isDuplicate) {
    return {
      success: true,
      message: `Skipped: Duplicate (GitHub #${existingIssue?.github_issue_number})`,
    };
  }

  const sentryUrl = `https://${SENTRY_ORG_SLUG}.sentry.io/issues/${issue.id}/`;

  const githubIssue = await createSentryGitHubIssue(issue, sentryUrl);
  if (!githubIssue) {
    return { success: false, message: "Failed to create GitHub issue" };
  }

  const projectItemId = await addToGitHubProject(
    GITHUB_PAT,
    githubIssue.nodeId,
  );

  await storeMapping(
    supabase,
    issue,
    githubIssue.number,
    githubIssue.url,
    projectItemId,
  );

  return {
    success: true,
    message: `Created GitHub issue #${githubIssue.number}${projectItemId ? " and added to project" : ""}`,
  };
}

/**
 * Handle internal integration issue.created
 */
async function handleIssueCreated(
  supabase: ReturnType<typeof createClient>,
  payload: InternalIntegrationPayload,
): Promise<{ success: boolean; message: string }> {
  const issue = payload.data.issue;

  if (!issue.isUnhandled) {
    return { success: true, message: "Skipped: Handled error" };
  }

  if (issue.level !== "fatal" && issue.level !== "error") {
    return { success: true, message: `Skipped: Level is ${issue.level}` };
  }

  const { isDuplicate, existingIssue } = await isIssueDuplicate(
    supabase,
    issue.shortId,
  );
  if (isDuplicate) {
    return {
      success: true,
      message: `Skipped: Duplicate (GitHub #${existingIssue?.github_issue_number})`,
    };
  }

  const sentryUrl = `https://${SENTRY_ORG_SLUG}.sentry.io/issues/${issue.id}/`;

  const githubIssue = await createSentryGitHubIssue(issue, sentryUrl);
  if (!githubIssue) {
    return { success: false, message: "Failed to create GitHub issue" };
  }

  const projectItemId = await addToGitHubProject(
    GITHUB_PAT,
    githubIssue.nodeId,
  );
  await storeMapping(
    supabase,
    issue,
    githubIssue.number,
    githubIssue.url,
    projectItemId,
  );

  return {
    success: true,
    message: `Created GitHub issue #${githubIssue.number}${projectItemId ? " and added to project" : ""}`,
  };
}

/**
 * Handle internal integration issue.resolved
 */
async function handleIssueResolved(
  supabase: ReturnType<typeof createClient>,
  payload: InternalIntegrationPayload,
): Promise<{ success: boolean; message: string }> {
  const issue = payload.data.issue;
  const closed = await closeSentryGitHubIssue(supabase, issue.shortId);

  return {
    success: true,
    message: closed
      ? `Closed GitHub issue for ${issue.shortId}`
      : `No GitHub issue to close for ${issue.shortId}`,
  };
}

/**
 * Detect payload type
 */
function isServiceHookPayload(payload: unknown): payload is ServiceHookPayload {
  return (
    typeof payload === "object" &&
    payload !== null &&
    "event" in payload &&
    "project_slug" in payload
  );
}

function isInternalIntegrationPayload(
  payload: unknown,
): payload is InternalIntegrationPayload {
  return (
    typeof payload === "object" &&
    payload !== null &&
    "action" in payload &&
    "data" in payload
  );
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    if (!SENTRY_WEBHOOK_SECRET || !GITHUB_PAT) {
      console.error("Missing required environment variables");
      return new Response(JSON.stringify({ error: "Webhook not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload = await req.text();
    const signature = req.headers.get("sentry-hook-signature");
    const resource = req.headers.get("sentry-hook-resource");

    const isValid = await verifySentrySignature(
      payload,
      signature,
      SENTRY_WEBHOOK_SECRET,
    );
    if (!isValid) {
      console.error("Invalid Sentry webhook signature");
      return new Response(JSON.stringify({ error: "Invalid signature" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const webhookPayload = JSON.parse(payload);

    console.log(
      `Received Sentry webhook: resource=${resource}`,
      JSON.stringify(webhookPayload).slice(0, 500),
    );

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    let result: { success: boolean; message: string };

    if (isServiceHookPayload(webhookPayload)) {
      result = await handleServiceHookEvent(supabase, webhookPayload);
    } else if (isInternalIntegrationPayload(webhookPayload)) {
      switch (webhookPayload.action) {
        case "created":
          result = await handleIssueCreated(supabase, webhookPayload);
          break;
        case "resolved":
          result = await handleIssueResolved(supabase, webhookPayload);
          break;
        default:
          result = {
            success: true,
            message: `Unhandled action: ${webhookPayload.action}`,
          };
      }
    } else {
      result = { success: true, message: "Unknown payload format" };
    }

    console.log(`Webhook processed: ${result.message}`);

    return new Response(
      JSON.stringify({
        received: true,
        ...result,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("Error processing Sentry webhook:", error);

    return new Response(
      JSON.stringify({
        error: "Webhook processing failed",
        message: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
