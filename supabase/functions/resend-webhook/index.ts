// Resend Webhook Edge Function
// Handles Resend email events and creates GitHub issues for bounces/complaints

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { verifyResendSignature } from "../_shared/hmac.ts";
import {
  createGitHubIssue,
  addToGitHubProject,
  formatServiceIssueTitle,
  buildServiceIssueBody,
} from "../_shared/github.ts";
import {
  isDuplicateServiceEvent,
  storeServiceMapping,
} from "../_shared/webhook-utils.ts";
import type { IssuePriority } from "../_shared/webhook-utils.ts";
import { checkRateLimit } from "../_shared/rateLimit.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_WEBHOOK_SECRET = Deno.env.get("RESEND_WEBHOOK_SECRET")!;
const GITHUB_PAT = Deno.env.get("GITHUB_PAT")!;

interface ResendWebhookPayload {
  type: string;
  created_at: string;
  data: {
    email_id: string;
    from: string;
    to: string[];
    subject: string;
    bounce?: { message: string };
    complaint?: { feedback_type?: string };
  };
}

// Events that should create GitHub issues
const ISSUE_EVENTS: Record<
  string,
  { priority: IssuePriority; labels: string[]; prefix: string }
> = {
  "email.bounced": {
    priority: "P1",
    labels: ["resend", "email-bounce"],
    prefix: "BNC",
  },
  "email.complained": {
    priority: "P0",
    labels: ["resend", "spam-complaint", "priority-P0"],
    prefix: "SPM",
  },
};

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
    if (!RESEND_WEBHOOK_SECRET || !GITHUB_PAT) {
      console.error("Missing required environment variables");
      return new Response(JSON.stringify({ error: "Webhook not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload = await req.text();

    // Verify Svix signature
    const isValid = await verifyResendSignature(
      payload,
      {
        svixId: req.headers.get("svix-id"),
        svixTimestamp: req.headers.get("svix-timestamp"),
        svixSignature: req.headers.get("svix-signature"),
      },
      RESEND_WEBHOOK_SECRET,
    );

    if (!isValid) {
      console.error("Invalid Resend webhook signature");
      return new Response(JSON.stringify({ error: "Invalid signature" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const event: ResendWebhookPayload = JSON.parse(payload);
    console.log(`Received Resend event: ${event.type}`);

    // Check if this event type needs a GitHub issue
    const issueConfig = ISSUE_EVENTS[event.type];
    if (!issueConfig) {
      return new Response(
        JSON.stringify({
          received: true,
          message: `Event ${event.type} acknowledged`,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const emailId = event.data.email_id;
    const shortId = `${issueConfig.prefix}-${emailId.slice(-8)}`;

    // Dedup
    const isDup = await isDuplicateServiceEvent(supabase, "resend", emailId);
    if (isDup) {
      console.log(`Resend event ${emailId} already processed, skipping`);
      return new Response(
        JSON.stringify({ received: true, message: "Duplicate event" }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Rate limit: 10 per 15 min
    const rl = await checkRateLimit("github-issues:resend", {
      maxRequests: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!rl.allowed) {
      console.warn(
        "GitHub issue rate limit hit for resend, skipping issue creation",
      );
      return new Response(
        JSON.stringify({
          received: true,
          message: "Rate limited, event acknowledged",
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Build issue
    const summary =
      event.type === "email.bounced"
        ? `Email bounced to ${event.data.to?.[0] || "unknown"}`
        : `Spam complaint from ${event.data.to?.[0] || "unknown"}`;

    const sections = [
      { label: "Event", value: event.type },
      { label: "From", value: event.data.from },
      { label: "To", value: event.data.to?.join(", ") || "unknown" },
      { label: "Subject", value: event.data.subject || "N/A" },
      { label: "Email ID", value: emailId },
    ];

    if (event.data.bounce?.message) {
      sections.push({
        label: "Bounce Message",
        value: event.data.bounce.message,
      });
    }

    const title = formatServiceIssueTitle("Resend", shortId, summary);
    const body = buildServiceIssueBody(sections, [], "resend");

    const ghIssue = await createGitHubIssue({
      pat: GITHUB_PAT,
      title,
      body,
      labels: issueConfig.labels,
    });

    if (!ghIssue) {
      return new Response(
        JSON.stringify({
          received: true,
          message: "Failed to create GitHub issue",
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const projectItemId = await addToGitHubProject(GITHUB_PAT, ghIssue.nodeId);

    await storeServiceMapping(supabase, {
      source: "resend",
      sourceEventType: event.type,
      sourceEventId: emailId,
      sourceMetadata: { to: event.data.to, subject: event.data.subject },
      githubIssueNumber: ghIssue.number,
      githubIssueUrl: ghIssue.url,
      githubProjectItemId: projectItemId,
      priority: issueConfig.priority,
      title,
    });

    console.log(
      `Created GitHub issue #${ghIssue.number} for Resend ${event.type}`,
    );

    return new Response(
      JSON.stringify({
        received: true,
        message: `Created GitHub issue #${ghIssue.number}`,
        github_issue: ghIssue.number,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("Error processing Resend webhook:", error);

    // Return 200 to prevent retries
    return new Response(
      JSON.stringify({
        received: true,
        error: "Processing failed",
        message: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
