// Passkey Token Refresh Edge Function
// Exchanges refresh token for new access token with token rotation

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SignJWT } from "https://esm.sh/jose@5?target=deno";
import { getCorsHeaders } from "../_shared/cors.ts";
import { rateLimit, RATE_LIMITS } from "../_shared/rateLimit.ts";
import { TOKEN_CONFIG, logPasskeyEvent } from "../_shared/webauthn-config.ts";
import { hashToken, getUserWithRole } from "../_shared/crypto-utils.ts";

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const rateLimitResponse = await rateLimit(req, RATE_LIMITS.tokenRefresh, corsHeaders);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const { refresh_token } = await req.json();
    if (!refresh_token) {
      return new Response(JSON.stringify({ error: "Missing refresh_token" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const tokenHash = await hashToken(refresh_token);
    const { data: tokenRow, error: tokenError } = await supabaseAdmin
      .schema("webauthn").from("refresh_tokens").select("*").eq("token_hash", tokenHash).single();

    if (tokenError || !tokenRow) {
      return new Response(JSON.stringify({ error: "Invalid refresh token" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Breach detection: revoked token reuse revokes ALL user tokens
    if (tokenRow.revoked) {
      logPasskeyEvent("token_refresh_revoked_reuse", { userId: tokenRow.user_id });
      await supabaseAdmin.schema("webauthn").from("refresh_tokens")
        .update({ revoked: true, revoked_at: new Date().toISOString() })
        .eq("user_id", tokenRow.user_id).eq("revoked", false);
      return new Response(JSON.stringify({ error: "Refresh token has been revoked" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (new Date(tokenRow.expires_at) < new Date()) {
      return new Response(JSON.stringify({ error: "Refresh token has expired" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let userData;
    try {
      userData = await getUserWithRole(supabaseAdmin, tokenRow.user_id);
    } catch (userError) {
      logPasskeyEvent("token_refresh_user_error", { userId: tokenRow.user_id, error: (userError as Error).message });
      return new Response(JSON.stringify({ error: (userError as Error).message }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const jwtSecret = new TextEncoder().encode(Deno.env.get("JWT_SIGNING_SECRET")!);
    const supabaseRef = Deno.env.get("SUPABASE_URL")!.match(/https:\/\/(.+)\.supabase/)?.[1];
    const now = Math.floor(Date.now() / 1000);

    const accessToken = await new SignJWT({
      sub: userData.id, aud: "authenticated", role: "authenticated",
      email: userData.email, phone: userData.phone,
      user_metadata: { role: userData.role, first_name: userData.first_name, last_name: userData.last_name },
      app_metadata: { provider: "webauthn", providers: ["webauthn"] },
      aal: "aal2", amr: [{ method: "webauthn", timestamp: now }], session_id: crypto.randomUUID(),
    }).setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setIssuer(`https://${supabaseRef}.supabase.co/auth/v1`)
      .setIssuedAt(now).setExpirationTime(now + TOKEN_CONFIG.accessTokenExpiry).sign(jwtSecret);

    // Token rotation: revoke old, create new
    await supabaseAdmin.schema("webauthn").from("refresh_tokens").update({
      revoked: true, revoked_at: new Date().toISOString(), last_used_at: new Date().toISOString(),
    }).eq("id", tokenRow.id);

    const newRefreshToken = crypto.randomUUID() + "-" + crypto.randomUUID();
    const newRefreshTokenHash = await hashToken(newRefreshToken);

    await supabaseAdmin.schema("webauthn").from("refresh_tokens").insert({
      user_id: userData.id, token_hash: newRefreshTokenHash,
      user_agent: req.headers.get("user-agent") || null,
      ip_address: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
    });

    logPasskeyEvent("token_refresh_success", { userId: userData.id });

    return new Response(JSON.stringify({
      access_token: accessToken, refresh_token: newRefreshToken,
      expires_at: now + TOKEN_CONFIG.accessTokenExpiry,
    }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    console.error("passkey-token-refresh error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
