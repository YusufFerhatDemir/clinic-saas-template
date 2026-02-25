// Video Service
// Handles Daily.co video consultation recordings and emergency calls

import { supabase } from "@/lib/supabase";

export interface VideoRecording {
  id: string;
  roomName: string;
  startTime: string;
  endTime: string;
  duration: number;
  status: "processing" | "completed" | "expired";
  downloadUrl: string | null;
}

export const videoService = {
  async createVideoRoom(request: { doctorId: string; reason?: string }) {
    const { data, error } = await supabase.functions.invoke("video-recordings", {
      body: { action: "create_room", doctor_id: request.doctorId, reason: request.reason },
    });
    if (error) throw new Error(error.message || "Failed to create video room");
    return data as { roomUrl: string; roomName: string; token: string };
  },

  async listRecordings(options?: { limit?: number }) {
    const { data, error } = await supabase.functions.invoke("video-recordings", {
      body: { action: "list", ...options },
    });
    if (error) throw new Error(error.message || "Failed to list recordings");
    return { recordings: (data?.recordings || []) as VideoRecording[] };
  },

  async getDownloadUrl(recordingId: string): Promise<string> {
    const { data, error } = await supabase.functions.invoke("video-recordings", {
      body: { action: "download_url", recording_id: recordingId },
    });
    if (error) throw new Error(error.message || "Failed to get download URL");
    return data.download_url;
  },

  async createEmergencyCall(request: { patientId: string; reason: string }) {
    const { data, error } = await supabase.functions.invoke("video-recordings", {
      body: { action: "emergency_call", patient_id: request.patientId, reason: request.reason },
    });
    if (error) throw new Error(error.message || "Failed to create emergency call");
    return data as { roomUrl: string; roomName: string; token: string };
  },

  formatDuration(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    if (minutes < 60) return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}:${String(remainingMinutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
  },
};
