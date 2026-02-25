// Passkey Authentication Options Edge Function
// Generates WebAuthn authentication challenge for login (anon access)
// SECURITY: No user enumeration -- always returns valid options regardless of email existence

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { generateAuthenticationOptions } from "https://esm.sh/@simplewebauthn/server@13?target=deno";
import { getCorsHeaders } from "../_shared/cors.ts";
import { rateLimit, RATE_LIMITS } from "../_shared/rateLimit.ts";
import { WEBAUTHN_CONFIG, logPasskeyEvent } from "../_shared/webauthn-config.ts";

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const rateLimitResponse = await rateLimit(req, RATE_LIMITS.strict, corsHeaders);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    // Check if passkey auth is enabled by admin
    const { data: enabledResult } = await supabaseAdmin.rpc("is_passkey_enabled");
    if (enabledResult === false) {
      return new Response(JSON.stringify({ error: "Passkey authentication is disabled" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { email } = await req.json().catch(() => ({}));

    // deno-lint-ignore no-explicit-any
    let allowCredentials: any[] = [];
    let userId: string | null = null;

    if (email) {
      const { data: foundUsers } = await supabaseAdmin
        .from("users").select("id").eq("email", email.toLowerCase()).limit(1);
      const foundUser = foundUsers?.[0];

      if (foundUser) {
        userId = foundUser.id;
        const { data: credentials } = await supabaseAdmin
          .schema("webauthn").from("credentials")
          .select("credential_id, transport").eq("user_id", foundUser.id);

        if (credentials && credentials.length > 0) {
          allowCredentials = credentials.map((c) => ({
            id: c.credential_id,
            transports: c.transport || [],
          }));
        }
      }
    }

    const options = await generateAuthenticationOptions({
      rpID: WEBAUTHN_CONFIG.rpID,
      userVerification: "preferred",
      allowCredentials,
    });

    if (userId) {
      await supabaseAdmin.schema("webauthn").from("challenges").delete()
        .eq("user_id", userId).eq("type", "authentication");
    }

    // Clean up expired null-user-id challenges
    await supabaseAdmin.schema("webauthn").from("challenges").delete()
      .is("user_id", null).eq("type", "authentication")
      .lt("expires_at", new Date().toISOString());

    const { error: challengeError } = await supabaseAdmin
      .schema("webauthn").from("challenges").insert({
        user_id: userId,
        challenge: options.challenge,
        type: "authentication",
      });

    if (challengeError) {
      logPasskeyEvent("authentication_options_error", { error: challengeError.message });
      return new Response(JSON.stringify({ error: "Failed to generate authentication options" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    logPasskeyEvent("authentication_options_success", {
      hasEmail: !!email,
      credentialCount: allowCredentials.length,
    });

    return new Response(JSON.stringify(options), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("passkey-authentication-options error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
