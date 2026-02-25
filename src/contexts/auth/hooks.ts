/**
 * Auth Hooks - Backward Compatible + Role Helpers
 *
 * These hooks maintain backward compatibility with the original AuthContext.
 * They combine the split contexts into a single interface.
 *
 * For new code, prefer using the specific hooks:
 * - useAuthState() for auth state
 * - useAuthActions() for auth actions
 * - useProfile() for profile data
 */

import { useContext } from "react";
import { AuthStateContext, useAuthState } from "./AuthStateContext";
import { AuthActionsContext } from "./AuthActionsContext";
import { ProfileContext } from "./ProfileContext";
import type { AuthContextValue } from "./types";

/**
 * Combined auth hook - backward compatible with original useAuth()
 *
 * This hook combines all three contexts for compatibility with existing code.
 * New components should consider using specific hooks for better performance:
 * - useAuthState() - when you only need user/session info
 * - useAuthActions() - when you only need sign in/out actions
 * - useProfile() - when you only need profile data
 *
 * @example
 * const { user, signIn, signOut, patientProfile } = useAuth();
 */
export function useAuth(): AuthContextValue {
  const authState = useContext(AuthStateContext);
  const actions = useContext(AuthActionsContext);
  const profile = useContext(ProfileContext);

  if (!authState || !actions || !profile) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return {
    ...authState,
    ...profile,
    ...actions,
  };
}

/**
 * Role check hooks - convenient role guards for component logic
 */
export function useIsPatient(): boolean {
  const { role } = useAuthState();
  return role === "patient";
}

export function useIsDoctor(): boolean {
  const { role } = useAuthState();
  return role === "doctor";
}

export function useIsAdmin(): boolean {
  const { role } = useAuthState();
  return role === "admin";
}
