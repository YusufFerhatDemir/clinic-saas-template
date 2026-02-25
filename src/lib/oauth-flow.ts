/**
 * OAuth Flow State Management
 *
 * Utilities for managing OAuth flow state in localStorage.
 * Ensures OAuth flows have proper expiry and validation to prevent
 * stale data from affecting regular sign-ins.
 *
 * Security: Uses timestamp + nonce validation so only fresh OAuth flows
 * are processed. Prevents the "sticky role" bug where oauth_pending_role
 * persists and incorrectly applies to email/password sign-ins.
 */

import type { UserRole } from "@/contexts/auth/types";

export const OAUTH_STORAGE_KEYS = {
  PENDING_ROLE: "oauth_pending_role",
  FLOW_TIMESTAMP: "oauth_flow_timestamp",
  FLOW_NONCE: "oauth_flow_nonce",
} as const;

// OAuth flow expires after 5 minutes
const OAUTH_FLOW_EXPIRY_MS = 5 * 60 * 1000;

interface OAuthFlowData {
  role: UserRole;
  timestamp: number;
  nonce: string;
}

/**
 * Generates a cryptographically random nonce for OAuth flow validation.
 * Falls back to Math.random() if crypto.randomUUID is not available.
 */
function generateNonce(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
}

/**
 * Initiates an OAuth flow by storing the role and validation data in localStorage.
 * Call this BEFORE redirecting to the OAuth provider.
 */
export function initiateOAuthFlow(role: UserRole): void {
  const timestamp = Date.now();
  const nonce = generateNonce();

  localStorage.setItem(OAUTH_STORAGE_KEYS.PENDING_ROLE, role);
  localStorage.setItem(
    OAUTH_STORAGE_KEYS.FLOW_TIMESTAMP,
    timestamp.toString(),
  );
  localStorage.setItem(OAUTH_STORAGE_KEYS.FLOW_NONCE, nonce);
}

/**
 * Retrieves and validates the current OAuth flow data.
 * Returns null if no valid flow exists, flow expired, or data is corrupted.
 */
export function getValidOAuthFlow(): OAuthFlowData | null {
  const role = localStorage.getItem(
    OAUTH_STORAGE_KEYS.PENDING_ROLE,
  ) as UserRole | null;
  const timestampStr = localStorage.getItem(OAUTH_STORAGE_KEYS.FLOW_TIMESTAMP);
  const nonce = localStorage.getItem(OAUTH_STORAGE_KEYS.FLOW_NONCE);

  if (!role || !timestampStr || !nonce) {
    return null;
  }

  const timestamp = parseInt(timestampStr, 10);
  if (isNaN(timestamp)) {
    clearOAuthFlow();
    return null;
  }

  const age = Date.now() - timestamp;
  if (age > OAUTH_FLOW_EXPIRY_MS) {
    clearOAuthFlow();
    return null;
  }

  const validRoles: UserRole[] = ["patient", "doctor", "admin"];
  if (!validRoles.includes(role)) {
    clearOAuthFlow();
    return null;
  }

  return { role, timestamp, nonce };
}

/**
 * Clears all OAuth flow data from localStorage.
 * Call after processing callback, on expiry, or on validation error.
 */
export function clearOAuthFlow(): void {
  localStorage.removeItem(OAUTH_STORAGE_KEYS.PENDING_ROLE);
  localStorage.removeItem(OAUTH_STORAGE_KEYS.FLOW_TIMESTAMP);
  localStorage.removeItem(OAUTH_STORAGE_KEYS.FLOW_NONCE);
}

/**
 * Checks if the current page is the OAuth callback route.
 */
export function isOAuthCallbackRoute(): boolean {
  const path = window.location.pathname;
  return path === "/auth/callback" || path.startsWith("/auth/callback");
}

/**
 * Checks if there is any OAuth flow data in localStorage (no expiry check).
 */
export function hasOAuthFlowData(): boolean {
  return localStorage.getItem(OAUTH_STORAGE_KEYS.PENDING_ROLE) !== null;
}
