// Passkey Registration Verify Edge Function
// Verifies attestation response and stores credential

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { verifyRegistrationResponse } from "https://esm.sh/@simplewebauthn/server@13?target=deno";
import { getCorsHeaders } from "../_shared/cors.ts";
import { rateLimit, RATE_LIMITS } from "../_shared/rateLimit.ts";
import { WEBAUTHN_CONFIG, logPasskeyEvent } from "../_shared/webauthn-config.ts";
import { detectDeviceType, suggestDeviceName } from "../_shared/crypto-utils.ts";

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const rateLimitResponse = await rateLimit(req, RATE_LIMITS.standard, corsHeaders);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Missing or invalid Authorization header" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const token = authHeader.slice(7);
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { response, deviceName } = await req.json();
    if (!response) {
      return new Response(JSON.stringify({ error: "Missing registration response" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Retrieve stored challenge
    const { data: challengeRow, error: challengeError } = await supabaseAdmin
      .schema("webauthn").from("challenges").select("challenge")
      .eq("user_id", user.id).eq("type", "registration")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false }).limit(1).single();

    if (challengeError || !challengeRow) {
      return new Response(JSON.stringify({ error: "No pending registration challenge found" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const verification = await verifyRegistrationResponse({
      response,
      expectedChallenge: challengeRow.challenge,
      expectedOrigin: WEBAUTHN_CONFIG.expectedOrigins,
      expectedRPID: WEBAUTHN_CONFIG.rpID,
    });

    if (!verification.verified || !verification.registrationInfo) {
      logPasskeyEvent("registration_verify_failed", { userId: user.id });
      return new Response(JSON.stringify({ verified: false, error: "Verification failed" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { registrationInfo } = verification;
    const userAgent = req.headers.get("user-agent") || "";

    const { data: credential, error: insertError } = await supabaseAdmin
      .schema("webauthn").from("credentials").insert({
        user_id: user.id,
        credential_id: registrationInfo.credential.id,
        public_key: Buffer.from(registrationInfo.credential.publicKey).toString("base64url"),
        sign_count: registrationInfo.credential.counter,
        aaguid: registrationInfo.aaguid,
        transport: registrationInfo.credential.transports || [],
        backup_eligible: registrationInfo.credentialBackedUp ?? false,
        backup_state: registrationInfo.credentialBackedUp ?? false,
        device_name: deviceName || suggestDeviceName(userAgent) || "My Passkey",
        device_type: detectDeviceType(userAgent),
      }).select("id, device_name, created_at").single();

    if (insertError) {
      logPasskeyEvent("registration_store_error", { userId: user.id, error: insertError.message });
      return new Response(JSON.stringify({
        error: insertError.message.includes("Maximum number")
          ? "Maximum number of passkeys reached" : "Failed to store credential",
      }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Delete used challenge
    await supabaseAdmin.schema("webauthn").from("challenges").delete()
      .eq("user_id", user.id).eq("type", "registration");

    logPasskeyEvent("registration_verify_success", { userId: user.id, credentialId: credential?.id });

    return new Response(JSON.stringify({
      verified: true,
      credential: credential ? { id: credential.id, device_name: credential.device_name, created_at: credential.created_at } : undefined,
    }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    console.error("passkey-registration-verify error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
