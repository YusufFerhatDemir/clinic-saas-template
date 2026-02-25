// Passkey Revoke Token Edge Function
// Revokes refresh token on sign out

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { rateLimit, RATE_LIMITS } from "../_shared/rateLimit.ts";
import { logPasskeyEvent } from "../_shared/webauthn-config.ts";
import { hashToken } from "../_shared/crypto-utils.ts";

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const rateLimitResponse = await rateLimit(req, RATE_LIMITS.strict, corsHeaders);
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
    const { data: tokenRow } = await supabaseAdmin
      .schema("webauthn").from("refresh_tokens")
      .select("id, user_id, revoked").eq("token_hash", tokenHash).single();

    if (tokenRow && !tokenRow.revoked) {
      await supabaseAdmin.schema("webauthn").from("refresh_tokens")
        .update({ revoked: true, revoked_at: new Date().toISOString() })
        .eq("id", tokenRow.id);
      logPasskeyEvent("token_revoke_success", { userId: tokenRow.user_id });
    }

    // Always return success to prevent enumeration
    return new Response(JSON.stringify({ revoked: true }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("passkey-revoke-token error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
