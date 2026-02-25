// Appointment Reminder Edge Function (Cron: every 30 minutes)
// Checks upcoming appointments and sends reminders via in-app notification, email, and SMS

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const INTERNAL_API_KEY = Deno.env.get("INTERNAL_API_KEY") || "";

interface ReminderSettings {
  reminder_intervals: number[];
  email_enabled: boolean;
  sms_enabled: boolean;
  push_enabled: boolean;
}

interface UpcomingAppointment {
  id: string;
  patient_id: string;
  doctor_id: string;
  date: string;
  time: string;
  type: string;
  status: string;
  patient_user_id: string;
  patient_first_name: string;
  patient_last_name: string;
  doctor_first_name: string;
  doctor_last_name: string;
  doctor_title: string | null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200 });
  }

  const authHeader = req.headers.get("Authorization");
  const token = authHeader?.replace("Bearer ", "") || "";
  const isCron =
    token === SUPABASE_SERVICE_ROLE_KEY || token === INTERNAL_API_KEY;

  if (!isCron) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    // 1. Load reminder settings
    const { data: settingsRows, error: settingsError } = await supabase
      .from("appointment_reminder_settings")
      .select("*")
      .limit(1);

    if (settingsError) {
      console.error("Failed to load reminder settings:", settingsError);
      return new Response(
        JSON.stringify({ error: "Failed to load settings", details: settingsError.message }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }

    const settings: ReminderSettings = settingsRows?.[0] || {
      reminder_intervals: [1440, 60], // 24h + 1h defaults
      email_enabled: true,
      sms_enabled: true,
      push_enabled: true,
    };

    // 2. For each interval, find appointments in the reminder window
    const now = new Date();
    let totalSent = 0;
    const errors: string[] = [];

    for (const intervalMinutes of settings.reminder_intervals) {
      const windowStart = new Date(
        now.getTime() + (intervalMinutes - 30) * 60 * 1000,
      );
      const windowEnd = new Date(
        now.getTime() + (intervalMinutes + 30) * 60 * 1000,
      );

      const { data: appointments, error: apptError } = await supabase.rpc(
        "get_upcoming_appointments_for_reminders",
        {
          p_window_start: windowStart.toISOString(),
          p_window_end: windowEnd.toISOString(),
        },
      );

      if (apptError) {
        // Fallback: direct query if RPC doesn't exist
        console.warn("RPC not available, using direct query:", apptError.message);

        const windowStartDate = windowStart.toISOString().split("T")[0];
        const windowEndDate = windowEnd.toISOString().split("T")[0];

        const { data: rawAppts, error: rawError } = await supabase
          .from("appointments")
          .select(`
            id, patient_id, doctor_id, date, time, type, status,
            patient_profiles!inner(user_id, first_name, last_name),
            doctor_profiles!inner(user_id, first_name, last_name, title)
          `)
          .in("status", ["pending", "confirmed"])
          .gte("date", windowStartDate)
          .lte("date", windowEndDate);

        if (rawError) {
          errors.push(`Query failed for interval ${intervalMinutes}m: ${rawError.message}`);
          continue;
        }

        if (!rawAppts || rawAppts.length === 0) continue;

        for (const appt of rawAppts) {
          const apptDateTime = new Date(`${appt.date}T${appt.time}`);
          if (apptDateTime < windowStart || apptDateTime > windowEnd) continue;

          const patientProfile = appt.patient_profiles as unknown as {
            user_id: string; first_name: string; last_name: string;
          };
          const doctorProfile = appt.doctor_profiles as unknown as {
            user_id: string; first_name: string; last_name: string; title: string | null;
          };

          const sent = await sendReminders(supabase, settings, {
            id: appt.id,
            patient_id: appt.patient_id,
            doctor_id: appt.doctor_id,
            date: appt.date,
            time: appt.time,
            type: appt.type,
            status: appt.status,
            patient_user_id: patientProfile.user_id,
            patient_first_name: patientProfile.first_name,
            patient_last_name: patientProfile.last_name,
            doctor_first_name: doctorProfile.first_name,
            doctor_last_name: doctorProfile.last_name,
            doctor_title: doctorProfile.title,
          }, intervalMinutes, errors);
          totalSent += sent;
        }
        continue;
      }

      if (!appointments || appointments.length === 0) continue;

      for (const appt of appointments as UpcomingAppointment[]) {
        const sent = await sendReminders(supabase, settings, appt, intervalMinutes, errors);
        totalSent += sent;
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        reminders_sent: totalSent,
        errors: errors.length > 0 ? errors : undefined,
        processed_at: now.toISOString(),
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("Appointment reminder error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error", details: String(error) }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
});

async function sendReminders(
  supabase: ReturnType<typeof createClient>,
  settings: ReminderSettings,
  appointment: UpcomingAppointment,
  intervalMinutes: number,
  errors: string[],
): Promise<number> {
  let sent = 0;
  const doctorName =
    `${appointment.doctor_title || "Dr."} ${appointment.doctor_first_name} ${appointment.doctor_last_name}`.trim();
  const patientName =
    `${appointment.patient_first_name} ${appointment.patient_last_name}`.trim();
  const formattedDate = formatDate(appointment.date);
  const formattedTime = formatTime(appointment.time);
  const intervalLabel =
    intervalMinutes >= 1440
      ? `${Math.round(intervalMinutes / 1440)} day(s)`
      : `${intervalMinutes} minutes`;

  // 1. Always send in-app notification
  const inAppSent = await trySendChannel(
    supabase, appointment.id, intervalMinutes, "in_app",
    async () => {
      await supabase.from("notifications").insert({
        user_id: appointment.patient_user_id,
        type: "reminder",
        title: "Upcoming Appointment",
        body: `Your appointment with ${doctorName} is in ${intervalLabel} (${formattedDate} at ${formattedTime})`,
        data: {
          appointment_id: appointment.id,
          doctor_name: doctorName,
          date: appointment.date,
          time: appointment.time,
          type: appointment.type,
          interval_minutes: intervalMinutes,
        },
      });
    },
    errors,
  );
  if (inAppSent) sent++;

  // 2. Send email if enabled
  if (settings.email_enabled) {
    const emailSent = await trySendChannel(
      supabase, appointment.id, intervalMinutes, "email",
      async () => {
        const SUPABASE_URL_ENV = Deno.env.get("SUPABASE_URL")!;
        const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
        const emailResp = await fetch(`${SUPABASE_URL_ENV}/functions/v1/send-email`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${SERVICE_KEY}`,
          },
          body: JSON.stringify({
            user_id: appointment.patient_user_id,
            template: "appointment_reminder",
            data: { name: patientName, date: formattedDate, time: formattedTime, doctor_name: doctorName },
          }),
        });
        if (!emailResp.ok) {
          throw new Error(`Email send failed (${emailResp.status}): ${await emailResp.text()}`);
        }
      },
      errors,
    );
    if (emailSent) sent++;
  }

  // 3. Send SMS if enabled
  if (settings.sms_enabled) {
    const smsSent = await trySendChannel(
      supabase, appointment.id, intervalMinutes, "sms",
      async () => {
        const SUPABASE_URL_ENV = Deno.env.get("SUPABASE_URL")!;
        const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
        const smsResp = await fetch(`${SUPABASE_URL_ENV}/functions/v1/send-sms`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${SERVICE_KEY}`,
          },
          body: JSON.stringify({
            user_id: appointment.patient_user_id,
            template: "appointment_reminder",
            data: { date: formattedDate, time: formattedTime, doctor_name: doctorName },
          }),
        });
        if (!smsResp.ok) {
          throw new Error(`SMS send failed (${smsResp.status}): ${await smsResp.text()}`);
        }
      },
      errors,
    );
    if (smsSent) sent++;
  }

  return sent;
}

async function trySendChannel(
  supabase: ReturnType<typeof createClient>,
  appointmentId: string,
  intervalMinutes: number,
  channel: string,
  sendFn: () => Promise<void>,
  errors: string[],
): Promise<boolean> {
  try {
    const { data: existing } = await supabase
      .from("appointment_reminders_sent")
      .select("id")
      .eq("appointment_id", appointmentId)
      .eq("reminder_interval", intervalMinutes)
      .eq("channel", channel)
      .maybeSingle();

    if (existing) return false;

    await sendFn();

    const { error: insertError } = await supabase
      .from("appointment_reminders_sent")
      .insert({ appointment_id: appointmentId, reminder_interval: intervalMinutes, channel });

    if (insertError) {
      if (insertError.code === "23505") return false;
      console.warn(`Failed to record sent reminder: ${insertError.message}`);
    }
    return true;
  } catch (error) {
    errors.push(`${channel} reminder for appointment ${appointmentId} (${intervalMinutes}m): ${String(error)}`);
    return false;
  }
}

function formatDate(dateStr: string): string {
  try {
    const date = new Date(dateStr + "T00:00:00");
    return date.toLocaleDateString("en-US", {
      weekday: "long", year: "numeric", month: "long", day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function formatTime(timeStr: string): string {
  try {
    const [hours, minutes] = timeStr.split(":");
    return `${hours}:${minutes}`;
  } catch {
    return timeStr;
  }
}
