// Video Recordings Edge Function
// Handles Daily.co video room creation, recordings list, and emergency calls

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { userRateLimit, RATE_LIMITS } from "../_shared/rateLimit.ts";

const DAILY_API_KEY = Deno.env.get("DAILY_API_KEY") || "";
const DAILY_API_URL = "https://api.daily.co/v1";

async function createDailyRoom(roomName: string, options?: {
  expirationMinutes?: number; enableRecording?: boolean;
}) {
  const expTime = options?.expirationMinutes
    ? Math.floor(Date.now() / 1000) + options.expirationMinutes * 60
    : Math.floor(Date.now() / 1000) + 60 * 60;

  const response = await fetch(`${DAILY_API_URL}/rooms`, {
    method: "POST",
    headers: { Authorization: `Bearer ${DAILY_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: roomName, privacy: "private",
      properties: {
        exp: expTime,
        enable_recording: options?.enableRecording ? "cloud" : undefined,
        enable_chat: true, enable_screenshare: true, enable_knocking: true,
      },
    }),
  });

  if (!response.ok) throw new Error(`Failed to create Daily.co room: ${await response.text()}`);
  return response.json();
}

async function createMeetingToken(roomName: string, options?: {
  userName?: string; isOwner?: boolean; expirationMinutes?: number;
}): Promise<string> {
  const expTime = options?.expirationMinutes
    ? Math.floor(Date.now() / 1000) + options.expirationMinutes * 60
    : Math.floor(Date.now() / 1000) + 60 * 60;

  const response = await fetch(`${DAILY_API_URL}/meeting-tokens`, {
    method: "POST",
    headers: { Authorization: `Bearer ${DAILY_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      properties: {
        room_name: roomName,
        user_name: options?.userName || "Participant",
        is_owner: options?.isOwner || false, exp: expTime,
      },
    }),
  });

  if (!response.ok) throw new Error(`Failed to create meeting token: ${await response.text()}`);
  const data = await response.json();
  return data.token;
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rateLimitResponse = await userRateLimit(user.id, RATE_LIMITS.standard, corsHeaders, "video-recordings");
    if (rateLimitResponse) return rateLimitResponse;

    const body = await req.json();
    const { action } = body;

    switch (action) {
      case "create_room": {
        const { doctor_id, reason } = body;
        const timestamp = Date.now();
        const roomName = `consultation-${timestamp}`;
        const room = await createDailyRoom(roomName, { expirationMinutes: 120, enableRecording: true });

        // HIPAA: Use pseudonymized name in video metadata
        const patientPseudonym = `Patient-${user.id.slice(0, 6).toUpperCase()}`;
        const patientToken = await createMeetingToken(roomName, {
          userName: patientPseudonym, isOwner: false, expirationMinutes: 120,
        });

        return new Response(JSON.stringify({
          roomUrl: room.url, roomName: room.name, token: patientToken,
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "emergency_call": {
        const { patient_id, reason } = body;
        const { data: userRecord } = await supabase.from("users").select("role").eq("id", user.id).single();
        if (userRecord?.role !== "doctor") {
          return new Response(JSON.stringify({ error: "Only doctors can create emergency calls" }), {
            status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        const roomName = `emergency-${Date.now()}`;
        const room = await createDailyRoom(roomName, { expirationMinutes: 180, enableRecording: true });
        const doctorToken = await createMeetingToken(roomName, {
          userName: "Doctor", isOwner: true, expirationMinutes: 180,
        });

        return new Response(JSON.stringify({
          roomUrl: room.url, roomName: room.name, token: doctorToken,
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "list": {
        const { limit } = body;
        const response = await fetch(`${DAILY_API_URL}/recordings?limit=${limit || 20}`, {
          headers: { Authorization: `Bearer ${DAILY_API_KEY}` },
        });
        if (!response.ok) throw new Error("Failed to list recordings");
        const data = await response.json();
        const recordings = (data.data || []).map((rec: any) => ({
          id: rec.id, roomName: rec.room_name,
          startTime: rec.start_ts ? new Date(rec.start_ts * 1000).toISOString() : null,
          duration: rec.duration || 0,
          status: rec.status === "finished" ? "completed" : rec.status,
        }));
        return new Response(JSON.stringify({ recordings }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      default:
        return new Response(JSON.stringify({ error: "Unknown action" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    }
  } catch (error) {
    console.error("Video recordings error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
