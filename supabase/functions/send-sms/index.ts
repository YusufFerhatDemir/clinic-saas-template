// SMS Sending Edge Function using Twilio
// Handles verification codes and appointment reminders via SMS

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";
import { getCorsHeaders } from "../_shared/cors.ts";
import { userRateLimit, RATE_LIMITS } from "../_shared/rateLimit.ts";

const TWILIO_ACCOUNT_SID = Deno.env.get("TWILIO_ACCOUNT_SID")!;
const TWILIO_AUTH_TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN")!;
const TWILIO_PHONE_NUMBER = Deno.env.get("TWILIO_PHONE_NUMBER")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// Transactional/security templates that ALWAYS send regardless of user preference
const ALWAYS_SEND_SMS_TEMPLATES = new Set(["verification", "custom"]);

interface SmsRequest {
  user_id?: string;
  to?: string;
  template: "verification" | "appointment_reminder" | "approval" | "custom";
  data?: Record<string, unknown>;
  message?: string; // For custom template
}

function formatPhoneNumber(phone: string): string {
  // Remove all non-digit characters except +
  let cleaned = phone.replace(/[^\d+]/g, "");

  // Ensure it starts with +
  if (!cleaned.startsWith("+")) {
    // Assume default country code if no country code provided
    if (cleaned.startsWith("0")) {
      cleaned = "{{DEFAULT_COUNTRY_CODE}}" + cleaned.substring(1);
    } else {
      cleaned = "+" + cleaned;
    }
  }

  return cleaned;
}

function getVerificationMessage(code: string): string {
  return `{{CLINIC_NAME}}: Your verification code is ${code}. Valid for 10 minutes.`;
}

function getAppointmentReminderMessage(
  date: string,
  time: string,
  doctorName: string,
): string {
  return `{{CLINIC_NAME}} Appointment Reminder: ${date} at ${time} with ${doctorName}. Please arrive on time.`;
}

function getApprovalMessage(approved: boolean): string {
  if (approved) {
    return `{{CLINIC_NAME}}: Your account has been approved! You can now log in at {{APP_URL}}`;
  } else {
    return `{{CLINIC_NAME}}: Your registration request has been processed. Please check your email for more details.`;
  }
}

async function sendSms(to: string, body: string): Promise<boolean> {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;

  const formData = new URLSearchParams();
  formData.append("To", to);
  formData.append("From", TWILIO_PHONE_NUMBER);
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
      const error = await response.json();
      console.error("Twilio API error:", error);
      return false;
    }

    const result = await response.json();
    console.log("SMS sent successfully:", result.sid);
    return true;
  } catch (error) {
    console.error("Failed to send SMS:", error);
    return false;
  }
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Verify JWT token from Authorization header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Missing or invalid Authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const token = authHeader.replace("Bearer ", "");
    const supabaseAuth = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Verify the JWT and get the user
    const {
      data: { user: authUser },
      error: authError,
    } = await supabaseAuth.auth.getUser(token);

    if (authError || !authUser) {
      return new Response(
        JSON.stringify({ error: "Invalid or expired token" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Rate limit: strict (10 req/min) — Twilio cost + SMS abuse prevention
    const rateLimitResponse = await userRateLimit(
      authUser.id,
      RATE_LIMITS.strict,
      corsHeaders,
      "send-sms",
    );
    if (rateLimitResponse) return rateLimitResponse;

    const request: SmsRequest = await req.json();
    const { user_id, to, template, data, message } = request;

    // Security: If 'to' is provided directly, ALWAYS verify the caller is admin
    if (to) {
      const { data: userData } = await supabaseAuth
        .from("users")
        .select("role")
        .eq("id", authUser.id)
        .single();

      if (userData?.role !== "admin") {
        return new Response(
          JSON.stringify({
            error: "Only admins can send SMS to arbitrary numbers",
          }),
          {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
    }

    let recipientPhone = to;

    // Appointment-related templates that doctors can send to patients
    const appointmentTemplates = ["appointment_reminder"];

    // If user_id is provided, fetch user's phone number
    if (user_id && !to) {
      // Security: Non-admins can only send SMS to themselves (with exceptions for doctors)
      if (user_id !== authUser.id) {
        const { data: callerData } = await supabaseAuth
          .from("users")
          .select("role")
          .eq("id", authUser.id)
          .single();

        const isAdmin = callerData?.role === "admin";
        const isDoctor = callerData?.role === "doctor";
        const isAppointmentTemplate = appointmentTemplates.includes(template);

        // Allow if: admin OR (doctor sending appointment notification)
        if (!isAdmin && !(isDoctor && isAppointmentTemplate)) {
          return new Response(
            JSON.stringify({
              error: isDoctor
                ? "Doctors can only send appointment-related notifications to patients"
                : "Only admins can send SMS to other users",
            }),
            {
              status: 403,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            },
          );
        }
      }

      const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

      const { data: userData, error } = await supabase
        .from("users")
        .select("phone, notification_sms")
        .eq("id", user_id)
        .single();

      if (error || !userData?.phone) {
        return new Response(
          JSON.stringify({ error: "User phone number not found" }),
          {
            status: 404,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }

      recipientPhone = userData.phone;

      // Check notification preference — skip if user opted out (unless transactional)
      if (!ALWAYS_SEND_SMS_TEMPLATES.has(template)) {
        if (userData?.notification_sms === false) {
          return new Response(
            JSON.stringify({
              success: true,
              skipped: true,
              reason: "user_opted_out",
            }),
            {
              status: 200,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            },
          );
        }
      }
    }

    if (!recipientPhone) {
      return new Response(
        JSON.stringify({ error: "No recipient phone number provided" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Format phone number
    const formattedPhone = formatPhoneNumber(recipientPhone);

    let smsBody: string;

    switch (template) {
      case "verification":
        const code =
          (data?.code as string) || Math.random().toString().slice(2, 8);
        smsBody = getVerificationMessage(code);
        break;
      case "appointment_reminder":
        smsBody = getAppointmentReminderMessage(
          (data?.date as string) || "TBD",
          (data?.time as string) || "TBD",
          (data?.doctor_name as string) || "Your Doctor",
        );
        break;
      case "approval":
        smsBody = getApprovalMessage((data?.approved as boolean) ?? true);
        break;
      case "custom":
        if (!message) {
          return new Response(
            JSON.stringify({ error: "Custom template requires message" }),
            {
              status: 400,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            },
          );
        }
        smsBody = message;
        break;
      default:
        return new Response(JSON.stringify({ error: "Unknown template" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    }

    const success = await sendSms(formattedPhone, smsBody);

    if (!success) {
      return new Response(JSON.stringify({ error: "Failed to send SMS" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({ success: true, message: "SMS sent" }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("Error processing request:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
