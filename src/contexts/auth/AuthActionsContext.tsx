/**
 * AuthActionsContext - Authentication operations
 *
 * This context provides:
 * - signIn: Sign in with email/password
 * - signUp: Create new account
 * - signOut: Sign out
 * - resetPassword: Send password reset email
 * - updatePassword: Update current password
 * - refreshUser: Refresh user data
 * - signInWithGoogle: OAuth sign in with Google
 * - signInWithApple: OAuth sign in with Apple
 *
 * Components that need to perform auth actions should use this context.
 * Actions are stable references (memoized with useCallback).
 */

import { createContext, useContext } from "react";
import type { AuthActions } from "./types";

// Default no-op actions (will throw if used without provider)
const defaultActions: AuthActions = {
  signIn: async () => {
    throw new Error("AuthProvider not found");
  },
  signUp: async () => {
    throw new Error("AuthProvider not found");
  },
  signOut: async () => {
    throw new Error("AuthProvider not found");
  },
  resetPassword: async () => {
    throw new Error("AuthProvider not found");
  },
  updatePassword: async () => {
    throw new Error("AuthProvider not found");
  },
  refreshUser: async () => {
    throw new Error("AuthProvider not found");
  },
  signInWithGoogle: async () => {
    throw new Error("AuthProvider not found");
  },
  signInWithApple: async () => {
    throw new Error("AuthProvider not found");
  },
};

export const AuthActionsContext = createContext<AuthActions>(defaultActions);

/**
 * Hook to access auth actions
 *
 * Use this when you need to perform authentication operations
 * like signing in, signing out, or password management.
 *
 * @example
 * const { signIn, signOut } = useAuthActions();
 * await signIn(email, password);
 */
export function useAuthActions(): AuthActions {
  const context = useContext(AuthActionsContext);
  if (!context) {
    throw new Error("useAuthActions must be used within AuthProvider");
  }
  return context;
}
