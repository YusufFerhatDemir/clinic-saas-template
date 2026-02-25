/**
 * AuthStateContext - Read-only authentication state
 *
 * This context provides:
 * - user: The current authenticated user
 * - session: The Supabase session
 * - role: User's role (patient, doctor, admin)
 * - isLoading: Whether auth state is being loaded
 * - isAuthenticated: Whether user is authenticated
 *
 * Components that only need to read auth state should use this context
 * to avoid re-renders when actions change.
 */

import { createContext, useContext } from "react";
import type { AuthState } from "./types";

const defaultState: AuthState = {
  user: null,
  session: null,
  role: null,
  isLoading: true,
  isAuthenticated: false,
};

export const AuthStateContext = createContext<AuthState>(defaultState);

/**
 * Hook to access auth state
 *
 * Use this when you only need to read authentication state
 * (user info, loading state, authentication status)
 *
 * @example
 * const { user, isAuthenticated, isLoading } = useAuthState();
 */
export function useAuthState(): AuthState {
  const context = useContext(AuthStateContext);
  if (!context) {
    throw new Error("useAuthState must be used within AuthProvider");
  }
  return context;
}
