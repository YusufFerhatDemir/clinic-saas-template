// Payment Methods Edge Function
// Handles Stripe payment method management (add, list, delete, set default)

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14.14.0?target=deno";
import { getCorsHeaders } from "../_shared/cors.ts";
import { userRateLimit, RATE_LIMITS } from "../_shared/rateLimit.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY")!;

const stripe = new Stripe(STRIPE_SECRET_KEY, {
  apiVersion: "2023-10-16",
  httpClient: Stripe.createFetchHttpClient(),
});

type Action = "create_setup_intent" | "list" | "delete" | "set_default" | "get_or_create_customer";

interface RequestBody {
  action: Action;
  user_id: string;
  payment_method_id?: string;
  payment_method_type?: "card" | "sepa_debit";
}

async function getOrCreateStripeCustomer(
  supabaseAdmin: ReturnType<typeof createClient>,
  userId: string,
): Promise<string> {
  const { data: userData, error } = await supabaseAdmin
    .from("users").select("stripe_customer_id, email").eq("id", userId).single();
  if (error) throw new Error("User not found");
  if (userData.stripe_customer_id) return userData.stripe_customer_id;

  const { data: profile } = await supabaseAdmin
    .from("patient_profiles").select("first_name, last_name").eq("user_id", userId).single();

  const name = profile ? `${profile.first_name} ${profile.last_name}`.trim() : undefined;
  const customer = await stripe.customers.create({
    email: userData.email,
    name,
    metadata: { supabase_user_id: userId },
  });

  await supabaseAdmin.from("users").update({ stripe_customer_id: customer.id }).eq("id", userId);
  return customer.id;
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
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(authHeader.replace("Bearer ", ""));
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rl = await userRateLimit(user.id, RATE_LIMITS.strict, corsHeaders, "payment-methods");
    if (rl) return rl;

    if (!STRIPE_SECRET_KEY) {
      return new Response(JSON.stringify({ error: "Stripe is not configured" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body: RequestBody = await req.json();
    if (!body.action || !body.user_id) {
      return new Response(JSON.stringify({ error: "action and user_id are required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (body.user_id !== user.id) {
      return new Response(JSON.stringify({ error: "Forbidden: user_id mismatch" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const customerId = await getOrCreateStripeCustomer(supabaseAdmin, body.user_id);
    let result: unknown;

    switch (body.action) {
      case "get_or_create_customer":
        result = { customer_id: customerId };
        break;
      case "create_setup_intent": {
        const si = await stripe.setupIntents.create({
          customer: customerId,
          payment_method_types: [body.payment_method_type || "card"],
          usage: "off_session",
        });
        result = { client_secret: si.client_secret!, setup_intent_id: si.id };
        break;
      }
      case "list": {
        const [cards, sepa, customer] = await Promise.all([
          stripe.paymentMethods.list({ customer: customerId, type: "card" }),
          stripe.paymentMethods.list({ customer: customerId, type: "sepa_debit" }),
          stripe.customers.retrieve(customerId),
        ]);
        const defaultPm = typeof customer !== "string" && !customer.deleted
          ? (customer.invoice_settings?.default_payment_method as string | null) : null;

        result = {
          payment_methods: [
            ...cards.data.map((pm) => ({
              id: pm.id, type: "card", brand: pm.card?.brand || "unknown",
              last4: pm.card?.last4 || "****", exp_month: pm.card?.exp_month || 0,
              exp_year: pm.card?.exp_year || 0, is_default: pm.id === defaultPm,
            })),
            ...sepa.data.map((pm) => ({
              id: pm.id, type: "sepa_debit", brand: "sepa",
              last4: pm.sepa_debit?.last4 || "****", exp_month: 0, exp_year: 0,
              is_default: pm.id === defaultPm,
            })),
          ],
        };
        break;
      }
      case "delete":
        if (!body.payment_method_id) {
          return new Response(JSON.stringify({ error: "payment_method_id required" }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        await stripe.paymentMethods.detach(body.payment_method_id);
        result = { success: true, deleted: body.payment_method_id };
        break;
      case "set_default":
        if (!body.payment_method_id) {
          return new Response(JSON.stringify({ error: "payment_method_id required" }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        await stripe.customers.update(customerId, {
          invoice_settings: { default_payment_method: body.payment_method_id },
        });
        result = { success: true, default: body.payment_method_id };
        break;
      default:
        return new Response(JSON.stringify({ error: `Unknown action: ${body.action}` }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    }

    return new Response(JSON.stringify(result), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in payment-methods:", error);
    if (error instanceof Stripe.errors.StripeError) {
      return new Response(JSON.stringify({ error: "Payment processing error", code: error.code }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    return new Response(JSON.stringify({ error: "Operation failed" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
