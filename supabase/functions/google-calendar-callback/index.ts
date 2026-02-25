// Google Calendar OAuth Callback Edge Function
// Handles OAuth code exchange and stores tokens

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GOOGLE_CLIENT_ID = Deno.env.get("GOOGLE_CLIENT_ID")!;
const GOOGLE_CLIENT_SECRET = Deno.env.get("GOOGLE_CLIENT_SECRET")!;
const GOOGLE_CALENDAR_STATE_SECRET = Deno.env.get("GOOGLE_CALENDAR_STATE_SECRET")!;
const APP_URL = Deno.env.get("APP_URL") || "https://{{WEBAUTHN_RP_ID}}";

async function verifyState(payload: string, signature: string): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(GOOGLE_CALENDAR_STATE_SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["verify"],
  );
  const sigBytes = new Uint8Array(signature.match(/.{2}/g)!.map((b) => parseInt(b, 16)));
  return crypto.subtle.verify("HMAC", key, sigBytes, new TextEncoder().encode(payload));
}

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const url = new URL(req.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const error = url.searchParams.get("error");

    if (error) {
      return Response.redirect(`${APP_URL}/doctor/settings?calendar=error&reason=${error}`);
    }

    if (!code || !state) {
      return Response.redirect(`${APP_URL}/doctor/settings?calendar=error&reason=missing_params`);
    }

    // Verify HMAC-signed state
    const stateData = JSON.parse(atob(state));
    const isValid = await verifyState(stateData.payload, stateData.signature);
    if (!isValid) {
      return Response.redirect(`${APP_URL}/doctor/settings?calendar=error&reason=invalid_state`);
    }

    const { userId, role } = JSON.parse(stateData.payload);

    // Exchange code for tokens
    const redirectUri = `${SUPABASE_URL}/functions/v1/google-calendar-callback`;
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code, client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri, grant_type: "authorization_code",
      }),
    });

    if (!tokenResponse.ok) {
      return Response.redirect(`${APP_URL}/doctor/settings?calendar=error&reason=token_exchange_failed`);
    }

    const tokens = await tokenResponse.json();

    // Get Google email from userinfo
    const userinfoResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const userinfo = await userinfoResponse.json();

    // Store in database
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    await supabase.from("google_calendar_tokens").upsert({
      user_id: userId,
      google_email: userinfo.email,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
      is_active: true,
    }, { onConflict: "user_id" });

    const settingsPath = role === "doctor" ? "/doctor/settings" : "/settings";
    return Response.redirect(`${APP_URL}${settingsPath}?calendar=connected`);
  } catch (error) {
    console.error("Google Calendar callback error:", error);
    return Response.redirect(`${APP_URL}/doctor/settings?calendar=error&reason=internal_error`);
  }
});
