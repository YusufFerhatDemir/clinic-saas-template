/**
 * Auth Session Reader
 *
 * Synchronous session reader that bypasses Supabase JS's navigator.locks mechanism.
 * This is CRITICAL for CI E2E tests where getSession() contends with
 * onAuthStateChange(INITIAL_SESSION) and can take >2s, causing ProtectedRoute
 * to redirect to /login before the session is available.
 *
 * DO NOT replace this with supabase.auth.getSession() -- it will break CI.
 *
 * How it works:
 * 1. Reads Supabase's localStorage token directly (sb-{ref}-auth-token)
 * 2. Maps the stored user to the app's User type synchronously
 * 3. Returns immediately (0ms) vs getSession()'s navigator.locks (~2s in CI)
 */

import type { Session } from "@supabase/supabase-js";
import type { User, UserRole } from "@/contexts/auth/types";

/**
 * Read the Supabase session directly from localStorage without going through
 * supabase.auth.getSession(). This is a synchronous fast path that avoids
 * the navigator.locks contention between getSession() and onAuthStateChange
 * INITIAL_SESSION, which can cause >2s delays in CI environments.
 *
 * Returns the stored Session, or null if no valid session exists.
 */
export function readSessionFromStorage(): Session | null {
  try {
    if (typeof window === "undefined") return null;
    const url = import.meta.env.VITE_SUPABASE_URL;
    if (!url) return null;
    // Extract project ref from URL (e.g., "https://abc123.supabase.co" -> "abc123")
    const ref = new URL(url).hostname.split(".")[0];
    const raw = localStorage.getItem(`sb-${ref}-auth-token`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Supabase stores the session directly: { access_token, user, ... }
    if (parsed?.user?.id && parsed?.access_token) {
      return parsed as Session;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Map a Supabase auth user from a stored session to our local User type.
 * Used in the useState initializer (before hooks like useCallback are available).
 */
export function mapStoredSessionUser(authUser: Session["user"]): User {
  return {
    id: authUser.id,
    email: authUser.email || "",
    phone: authUser.phone || null,
    phone_verified: Boolean(authUser.phone_confirmed_at),
    role:
      (authUser.app_metadata?.role as UserRole) ||
      (authUser.user_metadata?.role as UserRole) ||
      "patient",
    status:
      (authUser.app_metadata?.status as User["status"]) ||
      (authUser.user_metadata?.status as User["status"]) ||
      "pending",
    language: (authUser.user_metadata?.language as string) || "en",
    notification_email: true,
    notification_sms: false,
    dark_mode: false,
    two_factor_enabled: false,
    two_factor_secret: null,
    stripe_customer_id: null,
    last_login_at: new Date().toISOString(),
    created_at: authUser.created_at,
    updated_at: new Date().toISOString(),
  };
}
