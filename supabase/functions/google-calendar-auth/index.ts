// Google Calendar Auth Edge Function
// Initiates OAuth flow for doctors to connect their Google Calendar

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { rateLimit, RATE_LIMITS } from "../_shared/rateLimit.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GOOGLE_CLIENT_ID = Deno.env.get("GOOGLE_CLIENT_ID")!;
const GOOGLE_CALENDAR_STATE_SECRET = Deno.env.get("GOOGLE_CALENDAR_STATE_SECRET")!;

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events email";

async function signState(payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(GOOGLE_CALENDAR_STATE_SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(signature)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const rl = await rateLimit(req, { ...RATE_LIMITS.standard, prefix: "google-calendar-auth" }, corsHeaders);
  if (rl) return rl;

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const role = user.app_metadata?.role || user.user_metadata?.role;
    if (role !== "doctor" && role !== "patient") {
      return new Response(JSON.stringify({ error: "Only doctors and patients can connect Google Calendar" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const nonce = crypto.randomUUID();
    const statePayload = JSON.stringify({ userId: user.id, role, nonce, timestamp: Date.now() });
    const signature = await signState(statePayload);
    const state = btoa(JSON.stringify({ payload: statePayload, signature }));

    const redirectUri = `${SUPABASE_URL}/functions/v1/google-calendar-callback`;
    const params = new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID, redirect_uri: redirectUri,
      response_type: "code", scope: CALENDAR_SCOPE,
      access_type: "offline", prompt: "consent", state,
      include_granted_scopes: "true",
    });

    const provider = user.app_metadata?.provider;
    if (provider === "google" && user.email) params.set("login_hint", user.email);

    return new Response(JSON.stringify({ url: `${GOOGLE_AUTH_URL}?${params.toString()}` }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Google Calendar auth error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
