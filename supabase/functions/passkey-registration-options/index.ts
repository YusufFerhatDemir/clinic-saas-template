// Passkey Registration Options Edge Function
// Generates WebAuthn registration challenge for authenticated users

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { generateRegistrationOptions } from "https://esm.sh/@simplewebauthn/server@13?target=deno";
import { getCorsHeaders } from "../_shared/cors.ts";
import { rateLimit, RATE_LIMITS } from "../_shared/rateLimit.ts";
import {
  WEBAUTHN_CONFIG,
  TOKEN_CONFIG,
  logPasskeyEvent,
} from "../_shared/webauthn-config.ts";

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const rateLimitResponse = await rateLimit(req, RATE_LIMITS.standard, corsHeaders);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Missing or invalid Authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const token = authHeader.slice(7);
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { deviceName } = await req.json().catch(() => ({}));

    // Check credential limit
    const { count } = await supabaseAdmin
      .schema("webauthn")
      .from("credentials")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id);

    if ((count || 0) >= TOKEN_CONFIG.maxCredentialsPerUser) {
      return new Response(
        JSON.stringify({ error: "Maximum number of passkeys reached" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Get existing credentials (for excludeCredentials)
    const { data: existingCreds } = await supabaseAdmin
      .schema("webauthn")
      .from("credentials")
      .select("credential_id, transport")
      .eq("user_id", user.id);

    const options = await generateRegistrationOptions({
      rpName: WEBAUTHN_CONFIG.rpName,
      rpID: WEBAUTHN_CONFIG.rpID,
      userID: new TextEncoder().encode(user.id),
      userName: user.email || user.id,
      userDisplayName:
        `${user.user_metadata?.first_name || ""} ${user.user_metadata?.last_name || ""}`.trim() ||
        user.email ||
        "User",
      attestationType: "none",
      authenticatorSelection: {
        residentKey: "preferred",
        userVerification: "preferred",
        authenticatorAttachment: "platform",
      },
      excludeCredentials: (existingCreds || []).map((c) => ({
        id: c.credential_id,
        transports: c.transport || [],
      })),
    });

    // Delete old challenges for this user/type before creating new one
    await supabaseAdmin
      .schema("webauthn")
      .from("challenges")
      .delete()
      .eq("user_id", user.id)
      .eq("type", "registration");

    const { error: challengeError } = await supabaseAdmin
      .schema("webauthn")
      .from("challenges")
      .insert({
        user_id: user.id,
        challenge: options.challenge,
        type: "registration",
      });

    if (challengeError) {
      logPasskeyEvent("registration_options_error", {
        userId: user.id,
        error: challengeError.message,
      });
      return new Response(
        JSON.stringify({ error: "Failed to generate registration options" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    logPasskeyEvent("registration_options_success", {
      userId: user.id,
      deviceName: deviceName || null,
    });

    return new Response(JSON.stringify(options), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("passkey-registration-options error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
