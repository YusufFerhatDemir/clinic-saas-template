import { supabase } from "@/lib/supabase";

export interface GoogleCalendarStatus {
  connected: boolean;
  google_email?: string;
  calendar_id?: string;
  is_active?: boolean;
  last_sync_at?: string;
  last_sync_status?: "success" | "failed" | "partial";
  last_sync_error?: string;
  sync_count?: number;
  created_at?: string;
  error?: string;
}

export const googleCalendarService = {
  async getAuthUrl(): Promise<{ url: string }> {
    const { data, error } = await supabase.functions.invoke("google-calendar-auth", {
      method: "POST", body: {},
    });
    if (error) throw new Error(error.message || "Failed to get auth URL");
    return data;
  },

  async getStatus(doctorId: string): Promise<GoogleCalendarStatus> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.rpc as any)("get_google_calendar_status", {
      p_doctor_id: doctorId,
    });
    if (error) throw new Error(error.message || "Failed to get calendar status");
    return data as unknown as GoogleCalendarStatus;
  },

  async syncAppointment(appointmentId: string): Promise<void> {
    const { error } = await supabase.functions.invoke("google-calendar-sync", {
      body: { action: "sync_appointment", appointmentId },
    });
    if (error) throw new Error(error.message || "Failed to sync appointment");
  },

  async deleteAppointment(appointmentId: string): Promise<void> {
    const { error } = await supabase.functions.invoke("google-calendar-sync", {
      body: { action: "delete_appointment", appointmentId },
    });
    if (error) throw new Error(error.message || "Failed to delete appointment");
  },

  async fullSync(): Promise<{ synced: number; failed: number }> {
    const { data, error } = await supabase.functions.invoke("google-calendar-sync", {
      body: { action: "full_sync" },
    });
    if (error) throw new Error(error.message || "Failed to full sync");
    return data;
  },

  async disconnect(): Promise<void> {
    const { error } = await supabase.functions.invoke("google-calendar-sync", {
      body: { action: "disconnect" },
    });
    if (error) throw new Error(error.message || "Failed to disconnect");
  },
};
