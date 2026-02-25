/**
 * Auth Context - Split Context Architecture
 *
 * This module exports a split auth context system for better performance:
 * - AuthStateContext: Read-only state (user, session, role, isLoading)
 * - AuthActionsContext: Actions (signIn, signOut, etc.)
 * - ProfileContext: Profile data (patientProfile, doctorProfile)
 *
 * For backward compatibility, useAuth() hook combines all three contexts.
 */

// Types
export * from "./types";

// Contexts
export { AuthStateContext, useAuthState } from "./AuthStateContext";
export { AuthActionsContext } from "./AuthActionsContext";
export { ProfileContext, useProfile } from "./ProfileContext";

// Combined Provider
export { AuthProvider } from "./AuthProvider";

// Combined hooks (backward compatible)
export { useAuth, useIsPatient, useIsDoctor, useIsAdmin } from "./hooks";
