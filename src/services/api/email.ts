// Email Service - Wrapper for Supabase Edge Function

import { supabase } from "@/lib/supabase";
import { captureException, captureMessage } from "@/lib/sentry";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

export type EmailTemplate =
  | "welcome"
  | "approval"
  | "rejection"
  | "appointment_reminder"
  | "appointment_confirmation"
  | "appointment_cancelled"
  | "appointment_rescheduled"
  | "payment_confirmation"
  | "custom";

interface EmailRequest {
  user_id?: string;
  to?: string;
  template: EmailTemplate;
  data?: Record<string, unknown>;
}

interface EmailResponse {
  success: boolean;
  skipped?: boolean;
  reason?: string;
  message?: string;
  error?: string;
}

async function sendEmail(request: EmailRequest): Promise<EmailResponse> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      captureMessage(
        "EmailService: No active session for authentication",
        "warning",
      );
      return { success: false, error: "Authentication required" };
    }

    const response = await fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(request),
    });

    const result = await response.json();

    if (!response.ok) {
      const errorDetail = result.details
        ? `${result.error}: ${result.details}`
        : result.error;
      captureException(new Error(errorDetail || "Failed to send email"), {
        service: "email",
        status: response.status,
      });
      return { success: false, error: errorDetail || "Failed to send email" };
    }

    return { success: true, message: result.message };
  } catch (error) {
    captureException(error, { service: "email", method: "sendEmail" });
    return { success: false, error: "Failed to send email" };
  }
}

export const emailService = {
  sendEmail,

  async sendWelcomeEmail(userId: string): Promise<EmailResponse> {
    return sendEmail({ user_id: userId, template: "welcome" });
  },

  async sendApprovalEmail(userId: string): Promise<EmailResponse> {
    return sendEmail({ user_id: userId, template: "approval" });
  },

  async sendRejectionEmail(userId: string): Promise<EmailResponse> {
    return sendEmail({ user_id: userId, template: "rejection" });
  },

  async sendAppointmentReminder(
    userId: string,
    date: string,
    time: string,
    doctorName: string,
  ): Promise<EmailResponse> {
    return sendEmail({
      user_id: userId,
      template: "appointment_reminder",
      data: { date, time, doctor_name: doctorName },
    });
  },

  async sendAppointmentConfirmation(
    userId: string,
    date: string,
    time: string,
    doctorName: string,
  ): Promise<EmailResponse> {
    return sendEmail({
      user_id: userId,
      template: "appointment_confirmation",
      data: { date, time, doctor_name: doctorName },
    });
  },

  async sendAppointmentCancelled(
    userId: string,
    date: string,
    time: string,
    doctorName: string,
    cancelledBy: "patient" | "doctor",
  ): Promise<EmailResponse> {
    return sendEmail({
      user_id: userId,
      template: "appointment_cancelled",
      data: { date, time, doctor_name: doctorName, cancelled_by: cancelledBy },
    });
  },

  async sendAppointmentRescheduled(
    userId: string,
    oldDate: string,
    oldTime: string,
    newDate: string,
    newTime: string,
    doctorName: string,
  ): Promise<EmailResponse> {
    return sendEmail({
      user_id: userId,
      template: "appointment_rescheduled",
      data: {
        old_date: oldDate,
        old_time: oldTime,
        new_date: newDate,
        new_time: newTime,
        doctor_name: doctorName,
      },
    });
  },

  async sendPaymentConfirmation(
    userId: string,
    amount: number,
    currency: string,
    description: string,
  ): Promise<EmailResponse> {
    return sendEmail({
      user_id: userId,
      template: "payment_confirmation",
      data: { amount, currency, description },
    });
  },

  async sendCustomEmail(
    userId: string,
    subject: string,
    body: string,
  ): Promise<EmailResponse> {
    return sendEmail({
      user_id: userId,
      template: "custom",
      data: { subject, body },
    });
  },
};
