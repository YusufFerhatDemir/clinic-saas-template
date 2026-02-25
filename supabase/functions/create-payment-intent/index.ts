// Create Payment Intent Edge Function
// Creates a Stripe PaymentIntent and pending payment record in the database

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14.14.0?target=deno";
import { getCorsHeaders } from "../_shared/cors.ts";
import { userRateLimit, RATE_LIMITS } from "../_shared/rateLimit.ts";
import { safeErrorResponse } from "../_shared/safeError.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY")!;

const stripe = new Stripe(STRIPE_SECRET_KEY, {
  apiVersion: "2023-10-16",
  httpClient: Stripe.createFetchHttpClient(),
});

interface PaymentIntentRequest {
  amount_cents: number;
  description?: string;
  treatment_id?: string;
  appointment_id?: string;
  metadata?: Record<string, string>;
}

async function getOrCreateStripeCustomer(
  stripe: Stripe,
  supabaseAdmin: ReturnType<typeof createClient>,
  userId: string,
  email: string,
  name?: string,
): Promise<string> {
  const { data: userData } = await supabaseAdmin
    .from("users")
    .select("stripe_customer_id, email")
    .eq("id", userId)
    .single();

  if (userData?.stripe_customer_id) {
    return userData.stripe_customer_id;
  }

  const { data: profile } = await supabaseAdmin
    .from("patient_profiles")
    .select("first_name, last_name")
    .eq("user_id", userId)
    .single();

  const customerName =
    name ||
    (profile?.first_name && profile?.last_name
      ? `${profile.first_name} ${profile.last_name}`
      : email.split("@")[0]);

  const customer = await stripe.customers.create({
    email,
    name: customerName,
    metadata: {
      user_id: userId,
      source: "{{APP_SLUG}}",
    },
  });

  await supabaseAdmin
    .from("users")
    .update({ stripe_customer_id: customer.id })
    .eq("id", userId);

  return customer.id;
}

async function getPatientProfileId(
  supabaseAdmin: ReturnType<typeof createClient>,
  userId: string,
): Promise<string | null> {
  const { data: profile } = await supabaseAdmin
    .from("patient_profiles")
    .select("id")
    .eq("user_id", userId)
    .single();
  return profile?.id || null;
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (!STRIPE_SECRET_KEY) {
      return new Response(
        JSON.stringify({ error: "Stripe is not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const supabaseClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser(authHeader.replace("Bearer ", ""));

    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: "Invalid or expired token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const rateLimitResponse = await userRateLimit(user.id, RATE_LIMITS.strict, corsHeaders);
    if (rateLimitResponse) return rateLimitResponse;

    const body: PaymentIntentRequest = await req.json();
    const { amount_cents, description, treatment_id, appointment_id, metadata } = body;

    if (!amount_cents || amount_cents < 50) {
      return new Response(
        JSON.stringify({ error: "Amount must be at least 50 cents" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (amount_cents > 1000000) {
      return new Response(
        JSON.stringify({ error: "Amount exceeds maximum allowed" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const patientProfileId = await getPatientProfileId(supabaseAdmin, user.id);
    if (!patientProfileId) {
      return new Response(
        JSON.stringify({ error: "Patient profile not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const stripeCustomerId = await getOrCreateStripeCustomer(
      stripe, supabaseAdmin, user.id, user.email!,
    );

    const paymentIntent = await stripe.paymentIntents.create({
      amount: amount_cents,
      currency: "eur",
      customer: stripeCustomerId,
      description: description || "Treatment Payment",
      metadata: {
        user_id: user.id,
        patient_profile_id: patientProfileId,
        treatment_id: treatment_id || "",
        appointment_id: appointment_id || "",
        source: "{{APP_SLUG}}",
        ...metadata,
      },
      automatic_payment_methods: { enabled: true },
    });

    const { data: payment, error: paymentError } = await supabaseAdmin
      .from("payments")
      .insert({
        patient_id: patientProfileId,
        stripe_payment_intent_id: paymentIntent.id,
        stripe_customer_id: stripeCustomerId,
        amount_cents,
        currency: "EUR",
        status: "pending",
        description: description || "Treatment Payment",
        treatment_id: treatment_id || null,
        appointment_id: appointment_id || null,
      })
      .select("id")
      .single();

    if (paymentError) {
      console.error("Failed to create payment record:", paymentError);
    }

    return new Response(
      JSON.stringify({
        clientSecret: paymentIntent.client_secret!,
        paymentIntentId: paymentIntent.id,
        paymentId: payment?.id || "",
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    return safeErrorResponse(error, "Payment processing failed", corsHeaders);
  }
});
