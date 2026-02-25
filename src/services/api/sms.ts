import { supabase } from "@/lib/supabase";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

export type SmsTemplate =
  | "verification"
  | "appointment_reminder"
  | "approval"
  | "custom";

interface SmsRequest {
  user_id?: string;
  to?: string;
  template: SmsTemplate;
  data?: Record<string, unknown>;
  message?: string;
}

interface SmsResponse {
  success: boolean;
  skipped?: boolean;
  reason?: string;
  message?: string;
  error?: string;
}

async function sendSms(request: SmsRequest): Promise<SmsResponse> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      return { success: false, error: "Authentication required" };
    }

    const response = await fetch(`${SUPABASE_URL}/functions/v1/send-sms`, {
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
      return { success: false, error: errorDetail || "Failed to send SMS" };
    }

    return { success: true, message: result.message };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to send SMS",
    };
  }
}

export const smsService = {
  sendSms,
  async sendCustomSms(userId: string, message: string): Promise<SmsResponse> {
    return sendSms({ user_id: userId, template: "custom", message });
  },
};
