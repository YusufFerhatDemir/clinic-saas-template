/**
 * Send SMS Hook Edge Function
 *
 * Called by Supabase Auth's Send SMS Hook when OTP needs to be delivered.
 * Sends SMS via Twilio API.
 *
 * This is separate from a general send-sms function (for appointment reminders, etc.)
 * because Send SMS Hook uses a different auth mechanism (hook secret vs JWT).
 *
 * Required secrets: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER, HOOK_SECRET
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const TWILIO_ACCOUNT_SID = Deno.env.get("TWILIO_ACCOUNT_SID")!;
const TWILIO_AUTH_TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN")!;
const TWILIO_PHONE_NUMBER = Deno.env.get("TWILIO_PHONE_NUMBER");

interface SendSMSHookPayload {
  user: {
    id: string;
    phone: string;
    email?: string;
  };
  sms: {
    otp: string;
  };
}

// Ensure phone number is in E.164 format (starts with "+")
function formatE164(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, "");
  return cleaned.startsWith("+") ? cleaned : `+${cleaned}`;
}

// Mask phone for safe logging
function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "****";
  return `****${digits.slice(-4)}`;
}

async function sendSms(
  to: string,
  body: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN) {
    return { ok: false, error: "Twilio credentials not configured" };
  }

  const url = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;

  const formData = new URLSearchParams();
  formData.append("To", to);
  formData.append("From", TWILIO_PHONE_NUMBER!);
  formData.append("Body", body);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization:
          "Basic " + btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`),
      },
      body: formData.toString(),
    });

    if (!response.ok) {
      const errBody = await response.json();
      console.error("Twilio API error:", errBody);
      return {
        ok: false,
        error: `SMS failed: ${errBody?.message || "Unknown error"}`,
      };
    }

    const result = await response.json();
    console.log("SMS sent successfully:", result.sid);
    return { ok: true };
  } catch (error) {
    console.error("Failed to send SMS:", error);
    return {
      ok: false,
      error: `SMS service error: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  }
}

serve(async (req) => {
  // TODO: Verify hook signature using Standard Webhooks (HOOK_SECRET)
  const hookSecret = Deno.env.get("HOOK_SECRET");
  if (!hookSecret) {
    console.error("HOOK_SECRET not configured");
    return new Response(
      JSON.stringify({
        error: { http_code: 500, message: "Hook secret not configured" },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }

  const rawBody = await req.text();
  // TODO: Add signature verification here

  if (!TWILIO_PHONE_NUMBER) {
    console.error("TWILIO_PHONE_NUMBER not configured");
    return new Response(
      JSON.stringify({
        error: {
          http_code: 500,
          message: "TWILIO_PHONE_NUMBER not configured",
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }

  try {
    const payload: SendSMSHookPayload = JSON.parse(rawBody);
    const { user, sms } = payload;

    if (!user?.phone || !sms?.otp) {
      return new Response(
        JSON.stringify({
          error: { http_code: 400, message: "Invalid hook payload" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    // TODO: Customize message for your clinic. This example is bilingual.
    const message = `{{CLINIC_NAME}}: Your verification code is ${sms.otp}. Valid for 10 minutes.`;

    const result = await sendSms(formatE164(user.phone), message);

    if (!result.ok) {
      console.error(
        `Failed to send OTP to ${maskPhone(user.phone)}:`,
        result.error,
      );
      return new Response(
        JSON.stringify({
          error: {
            http_code: 500,
            message: result.error || "Failed to send SMS",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    console.log(`OTP sent to ${maskPhone(user.phone)} for user ${user.id}`);

    return new Response(JSON.stringify({}), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Send SMS Hook error:", error);
    return new Response(
      JSON.stringify({
        error: {
          http_code: 500,
          message: `Hook error: ${error instanceof Error ? error.message : "Unknown error"}`,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }
});
