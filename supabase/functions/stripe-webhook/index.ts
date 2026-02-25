// Stripe Webhook Edge Function
// Handles Stripe webhook events for payment status updates

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14.14.0?target=deno";
import { createLogger } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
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
const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY")!;
const STRIPE_WEBHOOK_SECRET = Deno.env.get("STRIPE_WEBHOOK_SECRET")!;
const INTERNAL_API_KEY = Deno.env.get("INTERNAL_API_KEY") || "";
const GITHUB_PAT = Deno.env.get("GITHUB_PAT") || "";

const stripe = new Stripe(STRIPE_SECRET_KEY, {
  apiVersion: "2023-10-16",
  httpClient: Stripe.createFetchHttpClient(),
});

const log = createLogger("stripe-webhook");

const HANDLED_EVENTS = [
  "payment_intent.succeeded",
  "payment_intent.payment_failed",
  "payment_intent.canceled",
  "payment_intent.processing",
  "charge.refunded",
  "charge.dispute.created",
] as const;

async function verifyStripeSignature(
  payload: string,
  signature: string | null,
): Promise<Stripe.Event | null> {
  if (!signature) return null;
  try {
    return await stripe.webhooks.constructEventAsync(payload, signature, STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    log.error("Stripe signature verification failed", {
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

async function getPaymentByStripeId(
  supabaseAdmin: ReturnType<typeof createClient>,
  paymentIntentId: string,
) {
  const { data, error } = await supabaseAdmin
    .from("payments")
    .select("id, patient_id, amount_cents, currency, description, status")
    .eq("stripe_payment_intent_id", paymentIntentId)
    .single();
  if (error) return null;
  return data;
}

async function getUserFromPatientProfile(
  supabaseAdmin: ReturnType<typeof createClient>,
  patientProfileId: string,
) {
  const { data: profile } = await supabaseAdmin
    .from("patient_profiles")
    .select("user_id, first_name, last_name")
    .eq("id", patientProfileId)
    .single();
  if (!profile) return null;

  const { data: user } = await supabaseAdmin
    .from("users")
    .select("email")
    .eq("id", profile.user_id)
    .single();
  if (!user) return null;

  return {
    user_id: profile.user_id,
    email: user.email,
    name: `${profile.first_name} ${profile.last_name}`,
  };
}

async function updatePaymentStatus(
  supabaseAdmin: ReturnType<typeof createClient>,
  paymentIntentId: string,
  status: string,
  updates: Record<string, unknown> = {},
) {
  const { error } = await supabaseAdmin
    .from("payments")
    .update({ status, updated_at: new Date().toISOString(), ...updates })
    .eq("stripe_payment_intent_id", paymentIntentId);
  return !error;
}

async function sendPaymentEmail(
  userId: string, amount: number, currency: string, description: string,
) {
  try {
    await fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${INTERNAL_API_KEY || SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify({
        user_id: userId,
        template: "payment_confirmation",
        data: { amount, currency, description },
      }),
    });
  } catch (error) {
    log.error("Error sending payment email", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

async function createNotification(
  supabaseAdmin: ReturnType<typeof createClient>,
  userId: string, type: string, title: string, body: string,
) {
  try {
    await supabaseAdmin.from("notifications").insert({ user_id: userId, type, title, body });
  } catch (error) {
    log.error("Error creating notification", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

async function handlePaymentSucceeded(
  supabaseAdmin: ReturnType<typeof createClient>,
  paymentIntent: Stripe.PaymentIntent,
) {
  const payment = await getPaymentByStripeId(supabaseAdmin, paymentIntent.id);
  if (!payment) return { success: true, message: "No matching payment record" };
  if (payment.status === "succeeded") return { success: true, message: "Already succeeded" };

  let receiptUrl: string | undefined;
  if (paymentIntent.latest_charge) {
    try {
      const charge = await stripe.charges.retrieve(paymentIntent.latest_charge as string);
      receiptUrl = charge.receipt_url || undefined;
    } catch { /* non-critical */ }
  }

  await updatePaymentStatus(supabaseAdmin, paymentIntent.id, "succeeded", { receipt_url: receiptUrl });

  const userInfo = await getUserFromPatientProfile(supabaseAdmin, payment.patient_id);
  if (userInfo) {
    await sendPaymentEmail(userInfo.user_id, payment.amount_cents / 100, payment.currency || "EUR", payment.description || "Medical services");
    const formatted = new Intl.NumberFormat("en-US", { style: "currency", currency: payment.currency || "EUR" }).format(payment.amount_cents / 100);
    await createNotification(supabaseAdmin, userInfo.user_id, "payment", "Payment Successful", `Your payment of ${formatted} has been processed successfully.`);
  }

  return { success: true, message: "Payment succeeded" };
}

async function handlePaymentFailed(
  supabaseAdmin: ReturnType<typeof createClient>,
  paymentIntent: Stripe.PaymentIntent,
) {
  const payment = await getPaymentByStripeId(supabaseAdmin, paymentIntent.id);
  if (!payment) return { success: true, message: "No matching payment record" };

  const errorMessage = paymentIntent.last_payment_error?.message || "Payment could not be processed";
  await updatePaymentStatus(supabaseAdmin, paymentIntent.id, "failed");

  const userInfo = await getUserFromPatientProfile(supabaseAdmin, payment.patient_id);
  if (userInfo) {
    await createNotification(supabaseAdmin, userInfo.user_id, "payment", "Payment Failed", `Your payment could not be processed. ${errorMessage}`);
  }

  await createGitHubIssueForStripeEvent(supabaseAdmin, paymentIntent.id, "payment_intent.payment_failed", "P1",
    ["stripe", "payment-failure"], `pi_${paymentIntent.id.slice(-8)}`, `Payment failed: ${errorMessage.slice(0, 80)}`,
    [
      { label: "Event", value: "payment_intent.payment_failed" },
      { label: "Amount", value: `${(paymentIntent.amount || 0) / 100} ${paymentIntent.currency?.toUpperCase() || "EUR"}` },
      { label: "Error", value: errorMessage },
    ],
    { payment_intent_id: paymentIntent.id, error: errorMessage },
  );

  return { success: true, message: "Payment failure recorded" };
}

async function handleChargeRefunded(
  supabaseAdmin: ReturnType<typeof createClient>,
  charge: Stripe.Charge,
) {
  const paymentIntentId = charge.payment_intent as string;
  if (!paymentIntentId) return { success: true, message: "No payment intent ID" };

  const payment = await getPaymentByStripeId(supabaseAdmin, paymentIntentId);
  if (!payment) return { success: true, message: "No matching payment record" };

  const refundStatus = charge.amount_refunded === charge.amount ? "refunded" : "partially_refunded";
  await updatePaymentStatus(supabaseAdmin, paymentIntentId, refundStatus);

  const userInfo = await getUserFromPatientProfile(supabaseAdmin, payment.patient_id);
  if (userInfo) {
    const formatted = new Intl.NumberFormat("en-US", { style: "currency", currency: charge.currency.toUpperCase() }).format(charge.amount_refunded / 100);
    await createNotification(supabaseAdmin, userInfo.user_id, "payment", "Payment Refunded", `A refund of ${formatted} has been processed.`);
  }

  await createGitHubIssueForStripeEvent(supabaseAdmin, charge.id, "charge.refunded", "P2",
    ["stripe", "refund"], `ch_${charge.id.slice(-8)}`, `Charge refunded (${refundStatus})`,
    [
      { label: "Event", value: "charge.refunded" },
      { label: "Status", value: refundStatus },
      { label: "Refund Amount", value: `${charge.amount_refunded / 100} ${charge.currency.toUpperCase()}` },
    ],
    { charge_id: charge.id, refund_status: refundStatus },
  );

  return { success: true, message: `Payment ${refundStatus}` };
}

async function handleDisputeCreated(
  supabaseAdmin: ReturnType<typeof createClient>,
  dispute: Stripe.Dispute,
) {
  const paymentIntentId = dispute.payment_intent as string;
  if (!paymentIntentId) return { success: true, message: "No payment intent ID" };

  const payment = await getPaymentByStripeId(supabaseAdmin, paymentIntentId);
  if (!payment) return { success: true, message: "No matching payment record" };

  await updatePaymentStatus(supabaseAdmin, paymentIntentId, "disputed");

  await createGitHubIssueForStripeEvent(supabaseAdmin, dispute.id, "charge.dispute.created", "P0",
    ["stripe", "dispute", "priority-P0"], `dp_${dispute.id.slice(-8)}`,
    `Payment dispute: ${dispute.reason || "unknown reason"}`,
    [
      { label: "Event", value: "charge.dispute.created" },
      { label: "Reason", value: dispute.reason || "unknown" },
      { label: "Amount", value: `${(dispute.amount || 0) / 100} ${dispute.currency?.toUpperCase() || "EUR"}` },
    ],
    { dispute_id: dispute.id, reason: dispute.reason, payment_intent_id: paymentIntentId },
  );

  return { success: true, message: "Dispute recorded" };
}

async function createGitHubIssueForStripeEvent(
  supabaseAdmin: ReturnType<typeof createClient>,
  eventId: string, eventType: string, priority: IssuePriority,
  labels: string[], shortId: string, summary: string,
  sections: { label: string; value: string }[],
  metadata?: Record<string, unknown>,
) {
  if (!GITHUB_PAT) return;
  try {
    const isDup = await isDuplicateServiceEvent(supabaseAdmin, "stripe", eventId);
    if (isDup) return;

    const rl = await checkRateLimit("github-issues:stripe", { maxRequests: 10, windowMs: 15 * 60 * 1000 });
    if (!rl.allowed) return;

    const title = formatServiceIssueTitle("Stripe", shortId, summary);
    const body = buildServiceIssueBody(sections, [{ label: "Stripe Dashboard", url: `https://dashboard.stripe.com/events/${eventId}` }], "stripe");

    const ghIssue = await createGitHubIssue({ pat: GITHUB_PAT, title, body, labels });
    if (!ghIssue) return;

    const projectItemId = await addToGitHubProject(GITHUB_PAT, ghIssue.nodeId);
    await storeServiceMapping(supabaseAdmin, {
      source: "stripe", sourceEventType: eventType, sourceEventId: eventId,
      sourceMetadata: metadata, githubIssueNumber: ghIssue.number,
      githubIssueUrl: ghIssue.url, githubProjectItemId: projectItemId,
      priority, title,
    });
  } catch (error) {
    log.error("Error creating GitHub issue", { error: error instanceof Error ? error.message : String(error) });
  }
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    if (!STRIPE_SECRET_KEY || !STRIPE_WEBHOOK_SECRET) {
      return new Response(JSON.stringify({ error: "Stripe webhook not configured" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload = await req.text();
    const event = await verifyStripeSignature(payload, req.headers.get("stripe-signature"));
    if (!event) {
      return new Response(JSON.stringify({ error: "Invalid webhook signature" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    let result: { success: boolean; message: string };

    switch (event.type) {
      case "payment_intent.succeeded":
        result = await handlePaymentSucceeded(supabaseAdmin, event.data.object as Stripe.PaymentIntent);
        break;
      case "payment_intent.payment_failed":
        result = await handlePaymentFailed(supabaseAdmin, event.data.object as Stripe.PaymentIntent);
        break;
      case "payment_intent.canceled":
        await updatePaymentStatus(supabaseAdmin, (event.data.object as Stripe.PaymentIntent).id, "cancelled");
        result = { success: true, message: "Payment cancelled" };
        break;
      case "payment_intent.processing":
        await updatePaymentStatus(supabaseAdmin, (event.data.object as Stripe.PaymentIntent).id, "processing");
        result = { success: true, message: "Payment processing" };
        break;
      case "charge.refunded":
        result = await handleChargeRefunded(supabaseAdmin, event.data.object as Stripe.Charge);
        break;
      case "charge.dispute.created":
        result = await handleDisputeCreated(supabaseAdmin, event.data.object as Stripe.Dispute);
        break;
      default:
        result = { success: true, message: `Unhandled event type: ${event.type}` };
    }

    return new Response(
      JSON.stringify({ received: true, event_type: event.type, event_id: event.id, ...result }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    log.error("Error processing Stripe webhook", { error: error instanceof Error ? error.message : String(error) });
    return new Response(
      JSON.stringify({ error: "Webhook processing failed" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
