/**
 * AuthProvider - Combined authentication provider
 *
 * Thin orchestrator (~140 LOC) that composes extracted hooks and modules:
 * - demo-auth-data: Demo user objects and helper functions
 * - auth-session-reader: Synchronous localStorage session reader (CI-critical)
 * - useAuthUserMapping: Maps Supabase users to local User type
 * - useLoadUserProfile: Loads patient/doctor profiles
 * - useAuthInitialization: Auth init + onAuthStateChange subscription
 * - useAuthActionsImpl: signIn, signOut, signUp, etc.
 *
 * Split Context Architecture:
 * 1. AuthStateContext - read-only state (user, session, role, isLoading)
 * 2. AuthActionsContext - auth operations (signIn, signOut, etc.)
 * 3. ProfileContext - profile data (patientProfile, doctorProfile)
 *
 * IMPORTANT: The readSessionFromStorage() sync reader is CRITICAL.
 * It prevents navigator.locks race condition where getSession() contends
 * with onAuthStateChange(INITIAL_SESSION), causing >2s delays and
 * ProtectedRoute redirects to /login in CI environments.
 */

import React, { useState, useEffect, useRef } from "react";
import { authStateManager } from "@/lib/auth-state-manager";
import { getDemoUser } from "@/lib/demo-auth-data";
import {
  readSessionFromStorage,
  mapStoredSessionUser,
} from "@/lib/auth-session-reader";
// TODO: Implement these hooks for your project
// import { useAuthUserMapping } from "@/hooks/useAuthUserMapping";
// import { useLoadUserProfile } from "@/hooks/useLoadUserProfile";
// import { useAuthInitialization } from "@/hooks/useAuthInitialization";
// import { useAuthActionsImpl } from "@/hooks/useAuthActionsImpl";

import { AuthStateContext } from "./AuthStateContext";
import { AuthActionsContext } from "./AuthActionsContext";
import { ProfileContext } from "./ProfileContext";
import type { AuthState, AuthActions, ProfileState } from "./types";

interface AuthProviderProps {
  children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  // State initialization: demo mode -> localStorage session -> loading
  const [authState, setAuthState] = useState<AuthState>(() => {
    const demoState = authStateManager.getDemoState();
    if (demoState.isActive && demoState.role) {
      const { user } = getDemoUser(demoState.role);
      return {
        user,
        session: null,
        role: user.role,
        isLoading: false,
        isAuthenticated: true,
      };
    }
    // Read Supabase session from localStorage synchronously.
    // This sets isAuthenticated=true on the VERY FIRST render, preventing
    // ProtectedRoute from redirecting to /login before useEffect runs.
    // Critical for CI where getSession() contends with navigator.locks.
    const storedSession = readSessionFromStorage();
    if (storedSession?.user) {
      const user = mapStoredSessionUser(storedSession.user);
      return {
        user,
        session: storedSession,
        role: user.role,
        isLoading: false,
        isAuthenticated: true,
      };
    }
    return {
      user: null,
      session: null,
      role: null,
      isLoading: true,
      isAuthenticated: false,
    };
  });

  const [profileState, setProfileState] = useState<ProfileState>(() => {
    const demoState = authStateManager.getDemoState();
    if (demoState.isActive && demoState.role === "patient") {
      const { profile } = getDemoUser(demoState.role);
      return { patientProfile: profile, doctorProfile: null };
    }
    return { patientProfile: null, doctorProfile: null };
  });

  const [isDemoMode, setIsDemoMode] = useState(() =>
    authStateManager.isDemoMode(),
  );

  // Refs to prevent race conditions
  const isSigningInRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // TODO: Compose your extracted hooks here
  // const { mapAuthUserToLocalUser, fetchUserStatus } = useAuthUserMapping();
  // const loadUserProfile = useLoadUserProfile(isMountedRef, setProfileState);
  // useAuthInitialization({ ... });
  // const actions = useAuthActionsImpl({ ... });

  // Placeholder actions — replace with useAuthActionsImpl hook
  const actions: AuthActions = {
    signIn: async () => {
      throw new Error("Not implemented — wire up useAuthActionsImpl");
    },
    signUp: async () => {
      throw new Error("Not implemented — wire up useAuthActionsImpl");
    },
    signOut: async () => {
      throw new Error("Not implemented — wire up useAuthActionsImpl");
    },
    resetPassword: async () => {
      throw new Error("Not implemented — wire up useAuthActionsImpl");
    },
    updatePassword: async () => {
      throw new Error("Not implemented — wire up useAuthActionsImpl");
    },
    refreshUser: async () => {
      throw new Error("Not implemented — wire up useAuthActionsImpl");
    },
    signInWithGoogle: async () => {
      throw new Error("Not implemented — wire up useAuthActionsImpl");
    },
    signInWithApple: async () => {
      throw new Error("Not implemented — wire up useAuthActionsImpl");
    },
  };

  // Suppress unused variable warnings for refs used by hooks
  void isDemoMode;
  void setIsDemoMode;
  void isSigningInRef;
  void setAuthState;
  void setProfileState;

  return (
    <AuthStateContext.Provider value={authState}>
      <AuthActionsContext.Provider value={actions}>
        <ProfileContext.Provider value={profileState}>
          {children}
        </ProfileContext.Provider>
      </AuthActionsContext.Provider>
    </AuthStateContext.Provider>
  );
}
