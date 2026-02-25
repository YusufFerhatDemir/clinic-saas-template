import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, handleCors } from "../_shared/cors.ts";
import { createLogger } from "../_shared/logger.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { JSZip } from "https://deno.land/x/jszip@0.11.0/mod.ts";

const logger = createLogger("data-export");

/**
 * GDPR Data Export — Generate ZIP of all user data.
 * Creates a downloadable ZIP containing JSON exports of user's data.
 */
serve(async (req: Request) => {
  if (req.method === "OPTIONS") return handleCors(req);

  try {
    // Authenticate user
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response("Unauthorized", { status: 401, headers: corsHeaders(req) });
    }

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    logger.info("Starting data export", { userId: user.id });

    const zip = new JSZip();

    // 1. User profile data
    const { data: profile } = await adminClient
      .from("patient_profiles")
      .select("*")
      .eq("user_id", user.id)
      .single();

    if (profile) {
      zip.addFile("profile.json", JSON.stringify(profile, null, 2));
    }

    // 2. Messages
    const { data: messages } = await adminClient
      .from("messages")
      .select("*")
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order("created_at", { ascending: false });

    if (messages?.length) {
      zip.addFile("messages.json", JSON.stringify(messages, null, 2));
    }

    // 3. Appointments
    const { data: appointments } = await adminClient
      .from("appointments")
      .select("*")
      .eq("patient_id", user.id)
      .order("created_at", { ascending: false });

    if (appointments?.length) {
      zip.addFile("appointments.json", JSON.stringify(appointments, null, 2));
    }

    // 4. Payments
    const { data: payments } = await adminClient
      .from("payments")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (payments?.length) {
      zip.addFile("payments.json", JSON.stringify(payments, null, 2));
    }

    // 5. Support tickets
    const { data: tickets } = await adminClient
      .from("support_tickets")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (tickets?.length) {
      zip.addFile("support_tickets.json", JSON.stringify(tickets, null, 2));
    }

    // 6. Notifications
    const { data: notifications } = await adminClient
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (notifications?.length) {
      zip.addFile("notifications.json", JSON.stringify(notifications, null, 2));
    }

    // Add metadata
    zip.addFile(
      "export_metadata.json",
      JSON.stringify(
        {
          exported_at: new Date().toISOString(),
          user_id: user.id,
          email: user.email,
          format_version: "1.0",
        },
        null,
        2
      )
    );

    // Generate ZIP
    const zipContent = await zip.generateAsync({ type: "uint8array" });

    // Log the export for audit
    await adminClient.from("data_export_requests").insert({
      user_id: user.id,
      status: "completed",
      file_size: zipContent.byteLength,
    });

    // Track download in PHI access log
    await adminClient.rpc("log_phi_access", {
      p_user_id: user.id,
      p_action: "data_export",
      p_resource_type: "full_export",
    });

    logger.info("Data export completed", {
      userId: user.id,
      size: zipContent.byteLength,
    });

    return new Response(zipContent, {
      status: 200,
      headers: {
        ...corsHeaders(req),
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="data-export-${new Date().toISOString().split("T")[0]}.zip"`,
      },
    });
  } catch (error) {
    logger.error("Data export failed", { error: String(error) });
    return new Response(
      JSON.stringify({ error: "Export failed" }),
      { status: 500, headers: { ...corsHeaders(req), "Content-Type": "application/json" } }
    );
  }
});
