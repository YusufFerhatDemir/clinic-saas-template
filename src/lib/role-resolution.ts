/**
 * Role Resolution Strategy
 *
 * Resolves and synchronizes user roles across data sources.
 *
 * Priority Order (Source of Truth):
 * 1. Database (public.users.role) - Primary source
 * 2. Supabase Auth (user_metadata.role) - Backup/sync
 * 3. Default ("patient") - Last resort fallback
 *
 * syncRoleSources() ensures both locations are consistent, which is
 * important after OAuth signup where the DB trigger defaults to "patient"
 * but the user may have selected "doctor" in the registration form.
 */

import { supabase } from "@/lib/supabase";
import type { UserRole } from "@/contexts/auth/types";

export type RoleSource = "database" | "user_metadata" | "default";

interface RoleResolutionResult {
  role: UserRole;
  source: RoleSource;
}

/**
 * Resolves the user's role by checking multiple sources in priority order.
 */
export async function resolveUserRole(
  userId: string,
): Promise<RoleResolutionResult> {
  // 1. Try to get role from database (source of truth)
  try {
    const { data, error } = await supabase
      .from("users")
      .select("role")
      .eq("id", userId)
      .single();

    if (!error && data?.role) {
      return { role: data.role as UserRole, source: "database" };
    }
  } catch {
    // Silent fallback to next source
  }

  // 2. Try to get role from user metadata
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user?.user_metadata?.role) {
      const metadataRole = user.user_metadata.role as UserRole;
      return { role: metadataRole, source: "user_metadata" };
    }
  } catch {
    // Silent fallback to default
  }

  // 3. Default fallback
  return { role: "patient", source: "default" };
}

/**
 * Synchronizes the user's role across both storage locations.
 * Updates both the database and Supabase auth metadata to ensure consistency.
 */
export async function syncRoleSources(
  userId: string,
  role: UserRole,
): Promise<{
  success: boolean;
  databaseUpdated: boolean;
  metadataUpdated: boolean;
  errors: string[];
}> {
  const errors: string[] = [];
  let databaseUpdated = false;
  let metadataUpdated = false;

  // Update database (primary source)
  try {
    const { error: dbError } = await supabase
      .from("users")
      .update({ role })
      .eq("id", userId);

    if (dbError) {
      errors.push(`Database update failed: ${dbError.message}`);
    } else {
      databaseUpdated = true;
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    errors.push(`Database update exception: ${message}`);
  }

  // Update auth metadata (backup/sync)
  try {
    const { error: metaError } = await supabase.auth.updateUser({
      data: { role },
    });

    if (metaError) {
      errors.push(`Metadata update failed: ${metaError.message}`);
    } else {
      metadataUpdated = true;
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    errors.push(`Metadata update exception: ${message}`);
  }

  const success = databaseUpdated || metadataUpdated;
  return { success, databaseUpdated, metadataUpdated, errors };
}
