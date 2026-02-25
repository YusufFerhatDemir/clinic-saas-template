// Email Sending Edge Function using Resend
// Handles welcome emails, approval/rejection notifications, and appointment reminders

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";
import { getCorsHeaders } from "../_shared/cors.ts";
import { userRateLimit, RATE_LIMITS } from "../_shared/rateLimit.ts";
import {
  getWelcomeEmailTemplate,
  getApprovalEmailTemplate,
  getRejectionEmailTemplate,
  getAppointmentReminderTemplate,
  getAppointmentConfirmationTemplate,
  getAppointmentCancelledTemplate,
  getAppointmentRescheduledTemplate,
  getPaymentConfirmationTemplate,
  getCustomEmailTemplate,
  getAdminVerificationTemplate,
  getAdminApprovalNeededTemplate,
  getAdminContactChangeTemplate,
} from "./templates/index.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const INTERNAL_API_KEY = Deno.env.get("INTERNAL_API_KEY") || "";

interface EmailRequest {
  user_id?: string;
  to?: string;
  template:
    | "welcome"
    | "approval"
    | "rejection"
    | "appointment_reminder"
    | "appointment_confirmation"
    | "appointment_cancelled"
    | "appointment_rescheduled"
    | "payment_confirmation"
    | "verification"
    | "admin_verification"
    | "admin_approval_needed"
    | "admin_contact_change"
    | "custom";
  data?: Record<string, unknown>;
}

interface EmailPayload {
  from: string;
  to: string;
  subject: string;
  html: string;
}

const FROM_EMAIL = "{{CLINIC_NAME}} <noreply@{{EMAIL_DOMAIN}}>";

// Transactional/security templates that ALWAYS send regardless of user preference
const ALWAYS_SEND_TEMPLATES = new Set([
  "welcome",
  "approval",
  "rejection",
  "admin_verification",
  "admin_approval_needed",
  "admin_contact_change",
  "custom",
]);

async function sendEmail(
  payload: EmailPayload,
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error("Resend API error:", {
        status: response.status,
        statusText: response.statusText,
      });
      return { success: false, error: JSON.stringify(error) };
    }

    return { success: true };
  } catch (error) {
    console.error("Failed to send email:", {
      code: (error as any)?.code,
      message: (error as any)?.message,
    });
    return { success: false, error: String(error) };
  }
}

function resolveTemplate(
  template: string,
  recipientName: string,
  data: Record<string, unknown> | undefined,
): { subject: string; html: string } | null {
  switch (template) {
    case "welcome":
      return getWelcomeEmailTemplate(recipientName);
    case "approval":
      return getApprovalEmailTemplate(recipientName);
    case "rejection":
      return getRejectionEmailTemplate(
        recipientName,
        data?.reason as string | undefined,
      );
    case "appointment_reminder":
      return getAppointmentReminderTemplate(
        recipientName,
        (data?.date as string) || "TBD",
        (data?.time as string) || "TBD",
        (data?.doctor_name as string) || "Your Doctor",
      );
    case "appointment_confirmation":
      return getAppointmentConfirmationTemplate(
        recipientName,
        (data?.date as string) || "TBD",
        (data?.time as string) || "TBD",
        (data?.doctor_name as string) || "Your Doctor",
      );
    case "appointment_cancelled":
      return getAppointmentCancelledTemplate(
        recipientName,
        (data?.date as string) || "TBD",
        (data?.time as string) || "TBD",
        (data?.doctor_name as string) || "Your Doctor",
        (data?.cancelled_by as string) || "doctor",
      );
    case "appointment_rescheduled":
      return getAppointmentRescheduledTemplate(
        recipientName,
        (data?.old_date as string) || "TBD",
        (data?.old_time as string) || "TBD",
        (data?.new_date as string) || "TBD",
        (data?.new_time as string) || "TBD",
        (data?.doctor_name as string) || "Your Doctor",
      );
    case "payment_confirmation":
      return getPaymentConfirmationTemplate(
        recipientName,
        (data?.amount as number) || 0,
        (data?.currency as string) || "USD",
        (data?.description as string) || "Medical services",
      );
    case "admin_verification":
      return getAdminVerificationTemplate(
        recipientName,
        (data?.code as string) || "000000",
        (data?.verify_link as string) || "",
      );
    case "admin_approval_needed":
      return getAdminApprovalNeededTemplate(
        recipientName,
        (data?.new_admin_name as string) || "Unknown",
        (data?.new_admin_email as string) || "",
      );
    case "admin_contact_change":
      return getAdminContactChangeTemplate(
        recipientName,
        (data?.code as string) || "000000",
        (data?.channel as string) || "email",
      );
    case "custom":
      if (!data?.subject || !data?.body) return null;
      return getCustomEmailTemplate(
        recipientName,
        data.subject as string,
        data.body as string,
      );
    default:
      return null;
  }
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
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

    // Check if the token is the service role key or internal API key
    const isServiceRoleCall =
      token === SUPABASE_SERVICE_ROLE_KEY ||
      (INTERNAL_API_KEY && token === INTERNAL_API_KEY);

    let authUser: { id: string } | null = null;

    if (isServiceRoleCall) {
      authUser = { id: "service-role" };
    } else {
      const {
        data: { user },
        error: authError,
      } = await supabaseAuth.auth.getUser(token);

      if (authError || !user) {
        return new Response(
          JSON.stringify({ error: "Invalid or expired token" }),
          {
            status: 401,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
      authUser = user;
    }

    // Rate limit: standard (100 req/min)
    if (!isServiceRoleCall) {
      const rateLimitResponse = await userRateLimit(
        authUser.id,
        RATE_LIMITS.standard,
        corsHeaders,
        "send-email",
      );
      if (rateLimitResponse) return rateLimitResponse;
    }

    const request: EmailRequest = await req.json();
    const { user_id, to, template, data } = request;

    // Security: If 'to' is provided directly, verify the caller is admin
    if (to && !isServiceRoleCall) {
      const { data: userData } = await supabaseAuth
        .from("users")
        .select("role")
        .eq("id", authUser.id)
        .single();

      if (userData?.role !== "admin") {
        return new Response(
          JSON.stringify({
            error: "Only admins can send emails to arbitrary addresses",
          }),
          {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
    }

    let recipientEmail = to;
    let recipientName = (data?.name as string) || "User";

    const appointmentTemplates = [
      "appointment_reminder",
      "appointment_confirmation",
      "appointment_cancelled",
      "appointment_rescheduled",
    ];

    // If user_id is provided, fetch user data
    if (user_id && !to) {
      if (user_id !== authUser.id && !isServiceRoleCall) {
        const { data: callerData } = await supabaseAuth
          .from("users")
          .select("role")
          .eq("id", authUser.id)
          .single();

        const isAdmin = callerData?.role === "admin";
        const isDoctor = callerData?.role === "doctor";
        const isAppointmentTemplate = appointmentTemplates.includes(template);

        if (!isAdmin && !(isDoctor && isAppointmentTemplate)) {
          return new Response(
            JSON.stringify({
              error: isDoctor
                ? "Doctors can only send appointment-related notifications to patients"
                : "Only admins can send emails to other users",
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
        .select("email, role, notification_email")
        .eq("id", user_id)
        .single();

      if (error || !userData) {
        return new Response(JSON.stringify({ error: "User not found" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      recipientEmail = userData.email;

      if (userData.role === "patient") {
        const { data: profile } = await supabase
          .from("patient_profiles")
          .select("first_name, last_name")
          .eq("user_id", user_id)
          .single();
        if (profile) {
          recipientName = `${profile.first_name} ${profile.last_name}`;
        }
      } else if (userData.role === "doctor") {
        const { data: profile } = await supabase
          .from("doctor_profiles")
          .select("first_name, last_name")
          .eq("user_id", user_id)
          .single();
        if (profile) {
          recipientName = `${profile.first_name} ${profile.last_name}`;
        }
      }

      // Check notification preference
      if (!ALWAYS_SEND_TEMPLATES.has(template)) {
        if (userData?.notification_email === false) {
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

    if (!recipientEmail) {
      return new Response(
        JSON.stringify({ error: "No recipient email provided" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const emailContent = resolveTemplate(template, recipientName, data);

    if (!emailContent) {
      const errorMsg =
        template === "custom"
          ? "Custom template requires subject and body in data"
          : "Unknown template";
      return new Response(JSON.stringify({ error: errorMsg }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const result = await sendEmail({
      from: FROM_EMAIL,
      to: recipientEmail,
      subject: emailContent.subject,
      html: emailContent.html,
    });

    if (!result.success) {
      return new Response(
        JSON.stringify({
          error: "Failed to send email",
          details: result.error,
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    return new Response(
      JSON.stringify({ success: true, message: "Email sent" }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("Error processing request:", {
      code: (error as any)?.code,
      message: (error as any)?.message,
    });
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
