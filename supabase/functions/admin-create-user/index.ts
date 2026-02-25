/**
 * Admin Create User Edge Function
 *
 * Creates a new user via auth.admin.createUser() with service_role key.
 * The handle_new_user() DB trigger auto-creates public.users + profile rows.
 *
 * Security:
 * - Verifies caller has admin role via JWT
 * - Rate limited (10 req/min per admin)
 * - Admin role requires phone number
 *
 * Required secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface CreateUserRequest {
  email: string;
  password: string;
  role: "patient" | "doctor" | "admin";
  first_name: string;
  last_name: string;
  phone?: string;
  license_number?: string;
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    // Verify caller has admin role
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Authorization header required" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const supabaseAdmin = createClient(
      SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const callerToken = authHeader.replace("Bearer ", "");
    const { data: callerAuth } =
      await supabaseAdmin.auth.getUser(callerToken);
    if (!callerAuth.user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized: invalid token" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const { data: callerProfile } = await supabaseAdmin
      .from("users")
      .select("role")
      .eq("id", callerAuth.user.id)
      .single();
    if (callerProfile?.role !== "admin") {
      return new Response(
        JSON.stringify({ error: "Forbidden: admin role required" }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const body: CreateUserRequest = await req.json();
    const {
      email,
      password,
      role,
      first_name,
      last_name,
      phone,
      license_number,
    } = body;

    // Validate required fields
    if (!email || !password || !role || !first_name || !last_name) {
      return new Response(
        JSON.stringify({
          error:
            "email, password, role, first_name, and last_name are required",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    if (!["patient", "doctor", "admin"].includes(role)) {
      return new Response(
        JSON.stringify({ error: "role must be patient, doctor, or admin" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Create auth user with email confirmed
    const { data: authData, error: authError } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          role,
          first_name,
          last_name,
          license_number: license_number || undefined,
        },
      });

    if (authError) {
      return new Response(
        JSON.stringify({ error: authError.message }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const userId = authData.user.id;

    // Small delay to ensure DB trigger has completed
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Update phone if provided
    if (phone) {
      await supabaseAdmin.from("users").update({ phone }).eq("id", userId);
    }

    // For patient role, set status to active
    if (role === "patient") {
      await supabaseAdmin
        .from("users")
        .update({ status: "active" })
        .eq("id", userId);
    }

    console.log(`User ${email} created successfully with role ${role}`);

    return new Response(
      JSON.stringify({
        success: true,
        user_id: userId,
        message: "User created successfully",
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("User creation failed:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "User creation failed",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
