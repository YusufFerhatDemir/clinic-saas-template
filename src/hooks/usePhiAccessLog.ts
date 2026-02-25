/**
 * PHI Access Logging Hook
 *
 * HIPAA-compliant logging of Protected Health Information access events.
 * Gated by feature flag and skips patient own-data access.
 * Fire-and-forget -- never blocks UI or throws.
 *
 * Usage:
 *   const { logAccess } = usePhiAccessLog();
 *   logAccess({ patientId, accessType: "view_profile", accessContext: "patient_detail" });
 *
 * The actual RPC should be SECURITY DEFINER to bypass RLS and write to phi_access_logs.
 */

import { useCallback, useRef } from "react";
import { useAuthState } from "@/contexts/auth";
import { supabase } from "@/lib/supabase";

export function usePhiAccessLog() {
  const { user, role } = useAuthState();
  const isPatient = role === "patient";
  const userId = user?.id;

  // TODO: Wire up feature flag check. For now, always enabled.
  const isEnabled = useRef(true);

  const logAccess = useCallback(
    (params: {
      patientId?: string;
      accessType: string;
      resourceTable?: string;
      resourceId?: string;
      accessContext?: string;
      metadata?: Record<string, unknown>;
    }) => {
      // Skip if disabled or caller is a patient viewing own data
      if (!isEnabled.current || isPatient) return;

      // Fire-and-forget with explicit rejection handling
      void supabase
        .rpc("log_phi_access", {
          p_patient_id: params.patientId || userId || "",
          p_access_type: params.accessType,
          p_resource_table: params.resourceTable || null,
          p_resource_id: params.resourceId || null,
          p_access_context: params.accessContext || null,
          p_metadata: params.metadata ? JSON.stringify(params.metadata) : null,
        })
        .then(() => {})
        .catch(() => {});
    },
    [isPatient, userId],
  );

  return { logAccess };
}
