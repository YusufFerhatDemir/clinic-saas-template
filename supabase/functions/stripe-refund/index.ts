// Stripe Refund Edge Function
// Initiates a refund through Stripe API for a given payment (admin-only)

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14.14.0?target=deno";
import { getCorsHeaders } from "../_shared/cors.ts";
import { rateLimit, RATE_LIMITS } from "../_shared/rateLimit.ts";
import { safeErrorResponse } from "../_shared/safeError.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY")!;

const stripe = new Stripe(STRIPE_SECRET_KEY, {
  apiVersion: "2023-10-16",
  httpClient: Stripe.createFetchHttpClient(),
});

interface RefundRequest {
  payment_id: string;
  amount?: number;
  reason?: "duplicate" | "fraudulent" | "requested_by_customer";
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const rl = await rateLimit(req, { ...RATE_LIMITS.strict, prefix: "stripe-refund" }, corsHeaders);
  if (rl) return rl;

  try {
    // Verify JWT and admin role
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const authClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: { user }, error: authError } = await authClient.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: callerData } = await authClient.from("users").select("role").eq("id", user.id).single();
    if (callerData?.role !== "admin") {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!STRIPE_SECRET_KEY) {
      return new Response(JSON.stringify({ error: "Stripe is not configured" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body: RefundRequest = await req.json();
    const { payment_id, amount, reason } = body;

    if (!payment_id) {
      return new Response(JSON.stringify({ error: "payment_id is required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { data: payment, error: paymentError } = await supabaseAdmin
      .from("payments")
      .select("id, stripe_payment_intent_id, amount_cents, status, patient_id")
      .eq("id", payment_id)
      .single();

    if (paymentError || !payment) {
      return new Response(JSON.stringify({ error: "Payment not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!payment.stripe_payment_intent_id) {
      return new Response(JSON.stringify({ error: "Payment has no Stripe payment intent" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (payment.status === "refunded") {
      return new Response(JSON.stringify({ error: "Payment has already been refunded" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (payment.status !== "succeeded") {
      return new Response(JSON.stringify({ error: "Only succeeded payments can be refunded" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const refundAmount = amount || payment.amount_cents;
    if (refundAmount > payment.amount_cents) {
      return new Response(JSON.stringify({ error: "Refund amount exceeds payment amount" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const refund = await stripe.refunds.create({
      payment_intent: payment.stripe_payment_intent_id,
      amount: refundAmount,
      reason: reason || "requested_by_customer",
    });

    const newStatus = refundAmount === payment.amount_cents ? "refunded" : "partially_refunded";
    await supabaseAdmin.from("payments").update({ status: newStatus, updated_at: new Date().toISOString() }).eq("id", payment_id);

    // Notify patient
    const { data: patientProfile } = await supabaseAdmin
      .from("patient_profiles")
      .select("user_id, first_name, last_name")
      .eq("id", payment.patient_id)
      .single();

    if (patientProfile) {
      const formatted = new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR" }).format(refundAmount / 100);
      await supabaseAdmin.from("notifications").insert({
        user_id: patientProfile.user_id,
        type: "payment",
        title: "Refund Processed",
        body: `A refund of ${formatted} has been initiated. It may take 5-10 business days to appear.`,
      });
    }

    return new Response(
      JSON.stringify({ success: true, refund_id: refund.id, status: refund.status, amount: refundAmount, payment_status: newStatus }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    return safeErrorResponse(error, "Refund processing failed", corsHeaders);
  }
});
