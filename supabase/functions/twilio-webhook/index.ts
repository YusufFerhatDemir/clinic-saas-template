// Twilio Webhook Edge Function
// Handles Twilio SMS status callbacks and creates GitHub issues for failures

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { verifyTwilioSignature } from "../_shared/hmac.ts";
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
import { checkRateLimit } from "../_shared/rateLimit.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const TWILIO_AUTH_TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN")!;
const GITHUB_PAT = Deno.env.get("GITHUB_PAT")!;

// Statuses that should create GitHub issues
const FAILURE_STATUSES = new Set(["failed", "undelivered"]);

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
    if (!TWILIO_AUTH_TOKEN || !GITHUB_PAT) {
      console.error("Missing required environment variables");
      return new Response(JSON.stringify({ error: "Webhook not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Twilio sends application/x-www-form-urlencoded
    const body = await req.text();
    const params: Record<string, string> = {};
    for (const [key, value] of new URLSearchParams(body)) {
      params[key] = value;
    }

    // Verify signature
    const twilioSignature = req.headers.get("x-twilio-signature");
    const webhookUrl = `${SUPABASE_URL}/functions/v1/twilio-webhook`;

    const isValid = await verifyTwilioSignature(
      params,
      twilioSignature,
      webhookUrl,
      TWILIO_AUTH_TOKEN,
    );

    if (!isValid) {
      console.error("Invalid Twilio webhook signature");
      return new Response(JSON.stringify({ error: "Invalid signature" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const messageSid = params.MessageSid || "";
    const messageStatus = params.MessageStatus || "";
    const errorCode = params.ErrorCode || "";
    const errorMessage = params.ErrorMessage || "";
    const to = params.To || "";
    const from = params.From || "";

    console.log(`Received Twilio status: ${messageStatus} for ${messageSid}`);

    // Only create issues for failures
    if (!FAILURE_STATUSES.has(messageStatus)) {
      return new Response(
        JSON.stringify({
          received: true,
          message: `Status ${messageStatus} acknowledged`,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const shortId = `SMS-${messageSid.slice(-8)}`;

    // Dedup
    const isDup = await isDuplicateServiceEvent(supabase, "twilio", messageSid);
    if (isDup) {
      console.log(`Twilio event ${messageSid} already processed, skipping`);
      return new Response(
        JSON.stringify({ received: true, message: "Duplicate event" }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Rate limit: 10 per 15 min
    const rl = await checkRateLimit("github-issues:twilio", {
      maxRequests: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!rl.allowed) {
      console.warn(
        "GitHub issue rate limit hit for twilio, skipping issue creation",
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

    const summary =
      messageStatus === "failed"
        ? `SMS delivery failed${errorCode ? ` (${errorCode})` : ""}`
        : `SMS undelivered${errorCode ? ` (${errorCode})` : ""}`;

    const labels =
      messageStatus === "failed"
        ? ["twilio", "sms-failure"]
        : ["twilio", "sms-undelivered"];

    const sections = [
      { label: "Status", value: messageStatus },
      { label: "To", value: to },
      { label: "From", value: from },
      { label: "MessageSid", value: messageSid },
    ];
    if (errorCode) sections.push({ label: "Error Code", value: errorCode });
    if (errorMessage)
      sections.push({ label: "Error Message", value: errorMessage });

    const title = formatServiceIssueTitle("Twilio", shortId, summary);
    const issueBody = buildServiceIssueBody(
      sections,
      [
        {
          label: "Twilio Console",
          url: `https://console.twilio.com/us1/monitor/logs/sms/${messageSid}`,
        },
      ],
      "twilio",
    );

    const ghIssue = await createGitHubIssue({
      pat: GITHUB_PAT,
      title,
      body: issueBody,
      labels,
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
      source: "twilio",
      sourceEventType: messageStatus,
      sourceEventId: messageSid,
      sourceMetadata: {
        to,
        from,
        error_code: errorCode,
        error_message: errorMessage,
      },
      githubIssueNumber: ghIssue.number,
      githubIssueUrl: ghIssue.url,
      githubProjectItemId: projectItemId,
      priority: "P1",
      title,
    });

    console.log(
      `Created GitHub issue #${ghIssue.number} for Twilio ${messageStatus}`,
    );

    // Twilio expects XML or empty 200 response
    return new Response(
      JSON.stringify({
        received: true,
        message: `Created GitHub issue #${ghIssue.number}`,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("Error processing Twilio webhook:", error);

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
