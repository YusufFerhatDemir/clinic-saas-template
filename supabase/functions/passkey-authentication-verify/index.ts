// Passkey Authentication Verify Edge Function
// Verifies assertion response, issues JWT via jose, and creates refresh token

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { verifyAuthenticationResponse } from "https://esm.sh/@simplewebauthn/server@13?target=deno";
import { SignJWT } from "https://esm.sh/jose@5?target=deno";
import { getCorsHeaders } from "../_shared/cors.ts";
import { rateLimit, RATE_LIMITS } from "../_shared/rateLimit.ts";
import { WEBAUTHN_CONFIG, TOKEN_CONFIG, logPasskeyEvent } from "../_shared/webauthn-config.ts";
import { hashToken, getUserWithRole } from "../_shared/crypto-utils.ts";

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const rateLimitResponse = await rateLimit(req, RATE_LIMITS.strict, corsHeaders);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const { response } = await req.json();
    if (!response) {
      return new Response(JSON.stringify({ error: "Missing authentication response" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    // Look up credential
    const credentialId = response.id;
    const { data: credential, error: credError } = await supabaseAdmin
      .schema("webauthn").from("credentials").select("*").eq("credential_id", credentialId).single();

    if (credError || !credential) {
      logPasskeyEvent("authentication_verify_credential_not_found", { credentialId });
      return new Response(JSON.stringify({ verified: false, error: "Credential not found" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get user data with role check
    let userData;
    try {
      userData = await getUserWithRole(supabaseAdmin, credential.user_id);
    } catch (userError) {
      logPasskeyEvent("authentication_verify_user_error", { userId: credential.user_id, error: (userError as Error).message });
      return new Response(JSON.stringify({ verified: false, error: (userError as Error).message }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Extract challenge from clientDataJSON
    let challengeFromClient: string;
    try {
      const clientDataRaw = response.clientDataJSON.replace(/-/g, "+").replace(/_/g, "/");
      const clientData = JSON.parse(atob(clientDataRaw));
      challengeFromClient = clientData.challenge;
    } catch {
      return new Response(JSON.stringify({ verified: false, error: "Invalid clientDataJSON" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: challengeRow } = await supabaseAdmin
      .schema("webauthn").from("challenges").select("challenge")
      .eq("challenge", challengeFromClient).eq("type", "authentication")
      .gt("expires_at", new Date().toISOString()).single();

    if (!challengeRow) {
      return new Response(JSON.stringify({ verified: false, error: "No valid authentication challenge found" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const publicKeyBytes = Uint8Array.from(
      atob(credential.public_key.replace(/-/g, "+").replace(/_/g, "/")),
      (c) => c.charCodeAt(0),
    );

    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challengeRow.challenge,
      expectedOrigin: WEBAUTHN_CONFIG.expectedOrigins,
      expectedRPID: WEBAUTHN_CONFIG.rpID,
      credential: {
        id: credential.credential_id,
        publicKey: publicKeyBytes,
        counter: credential.sign_count,
        transports: credential.transport || [],
      },
    });

    if (!verification.verified) {
      logPasskeyEvent("authentication_verify_failed", { userId: credential.user_id });
      return new Response(JSON.stringify({ verified: false, error: "Verification failed" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Clone detection
    const newCounter = verification.authenticationInfo.newCounter;
    const countersInUse = newCounter !== 0 || credential.sign_count !== 0;
    if (countersInUse && newCounter <= credential.sign_count) {
      logPasskeyEvent("authentication_verify_clone_detected", {
        userId: credential.user_id, storedCount: credential.sign_count, newCount: newCounter,
      });
      return new Response(JSON.stringify({ verified: false, error: "Potential credential cloning detected" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Update credential
    await supabaseAdmin.schema("webauthn").from("credentials").update({
      sign_count: newCounter, last_used_at: new Date().toISOString(),
    }).eq("id", credential.id);

    // Issue JWT
    const jwtSecret = new TextEncoder().encode(Deno.env.get("JWT_SIGNING_SECRET")!);
    const supabaseRef = Deno.env.get("SUPABASE_URL")!.match(/https:\/\/(.+)\.supabase/)?.[1];
    const now = Math.floor(Date.now() / 1000);

    const accessToken = await new SignJWT({
      sub: userData.id, aud: "authenticated", role: "authenticated",
      email: userData.email, phone: userData.phone,
      user_metadata: { role: userData.role, first_name: userData.first_name, last_name: userData.last_name },
      app_metadata: { provider: "webauthn", providers: ["webauthn"], role: userData.role, status: "active" },
      aal: "aal2", amr: [{ method: "webauthn", timestamp: now }], session_id: crypto.randomUUID(),
    }).setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setIssuer(`https://${supabaseRef}.supabase.co/auth/v1`)
      .setIssuedAt(now).setExpirationTime(now + TOKEN_CONFIG.accessTokenExpiry).sign(jwtSecret);

    // Generate refresh token
    const refreshToken = crypto.randomUUID() + "-" + crypto.randomUUID();
    const refreshTokenHash = await hashToken(refreshToken);

    await supabaseAdmin.schema("webauthn").from("refresh_tokens").insert({
      user_id: userData.id, token_hash: refreshTokenHash,
      user_agent: req.headers.get("user-agent") || null,
      ip_address: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
    });

    // Delete used challenge
    await supabaseAdmin.schema("webauthn").from("challenges").delete()
      .eq("challenge", challengeRow.challenge);

    logPasskeyEvent("authentication_verify_success", { userId: userData.id, role: userData.role });

    return new Response(JSON.stringify({
      verified: true, access_token: accessToken, refresh_token: refreshToken,
      expires_at: now + TOKEN_CONFIG.accessTokenExpiry,
      user: { id: userData.id, email: userData.email, role: userData.role, first_name: userData.first_name, last_name: userData.last_name },
    }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    console.error("passkey-authentication-verify error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
