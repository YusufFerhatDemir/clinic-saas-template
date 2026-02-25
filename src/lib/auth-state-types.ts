/**
 * Auth State Types
 *
 * Centralized type definitions for the auth state management system.
 * Used by AuthStateManager to ensure type safety across the application.
 */

/** Current version of the auth state schema */
export const AUTH_STATE_VERSION = 1;

/** Legacy localStorage keys for backwards compatibility */
export const LEGACY_KEYS = {
  DEMO_MODE: "{{APP_SLUG}}-demo-mode",
  DEMO_USER: "{{APP_SLUG}}-demo-user",
  REGISTRATION_PENDING: "{{APP_SLUG}}-registration-pending",
  TWO_FACTOR_ID: "{{APP_SLUG}}-2fa-factor-id",
} as const;

/** New centralized auth state key */
export const AUTH_STATE_KEY = "{{APP_SLUG}}-auth-state";

/** Two-factor authentication state */
export interface TwoFactorState {
  /** Factor ID returned from Supabase MFA enrollment */
  factorId: string | null;
  /** Timestamp when 2FA setup was initiated */
  setupStartedAt: number | null;
  /** Whether 2FA is currently being configured */
  isConfiguring: boolean;
}

/** Demo mode state */
export interface DemoState {
  /** Whether demo mode is active */
  isActive: boolean;
  /** Demo user role (patient, doctor, admin) */
  role: string | null;
  /** Demo user email */
  email: string | null;
  /** Timestamp when demo session started */
  startedAt: number | null;
}

/** Registration pending state */
export interface RegistrationState {
  /** Whether registration is pending approval */
  isPending: boolean;
  /** Registered email awaiting approval */
  email: string | null;
  /** Timestamp when registration was submitted */
  submittedAt: number | null;
}

/** Complete auth state data structure */
export interface AuthStateData {
  /** Schema version for future migrations */
  version: number;
  /** Two-factor authentication state */
  twoFactor: TwoFactorState;
  /** Demo mode state */
  demo: DemoState;
  /** Registration pending state */
  registration: RegistrationState;
  /** Timestamp of last state update */
  lastUpdatedAt: number;
}

/** Default empty auth state */
export const DEFAULT_AUTH_STATE: AuthStateData = {
  version: AUTH_STATE_VERSION,
  twoFactor: {
    factorId: null,
    setupStartedAt: null,
    isConfiguring: false,
  },
  demo: {
    isActive: false,
    role: null,
    email: null,
    startedAt: null,
  },
  registration: {
    isPending: false,
    email: null,
    submittedAt: null,
  },
  lastUpdatedAt: Date.now(),
};
