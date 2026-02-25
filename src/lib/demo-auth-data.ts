/**
 * Demo Auth Data
 *
 * Pure data and helper functions for demo/offline authentication mode.
 * These are extracted from AuthProvider for modularity and testability.
 *
 * Demo mode is development-only — disabled in production builds.
 * Configure demo emails via VITE_DEMO_EMAIL, VITE_PATIENT_EMAIL, etc.
 */

import type { User, PatientProfile, UserRole } from "@/contexts/auth/types";

// ============================================
// Demo User Objects
// ============================================

export const DEMO_USER: User = {
  id: "00000000-0000-0000-0000-000000000001",
  email: import.meta.env.VITE_DEMO_EMAIL || "demo@example.com",
  role: "patient" as UserRole,
  status: "active",
  phone: "{{DEFAULT_COUNTRY_CODE}} 30 87654321",
  phone_verified: true,
  two_factor_enabled: false,
  two_factor_secret: null,
  stripe_customer_id: null,
  language: "en",
  notification_email: true,
  notification_sms: true,
  dark_mode: false,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  last_login_at: new Date().toISOString(),
};

export const DEMO_PATIENT_USER: User = {
  id: "00000000-0000-0000-0000-000000000002",
  email: import.meta.env.VITE_PATIENT_EMAIL || "patient@example.com",
  role: "patient" as UserRole,
  status: "active",
  phone: "{{DEFAULT_COUNTRY_CODE}} 170 1234567",
  phone_verified: true,
  two_factor_enabled: false,
  two_factor_secret: null,
  stripe_customer_id: null,
  language: "en",
  notification_email: true,
  notification_sms: true,
  dark_mode: false,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  last_login_at: new Date().toISOString(),
};

export const DEMO_DOCTOR_USER: User = {
  id: "00000000-0000-0000-0000-000000000003",
  email: import.meta.env.VITE_DOCTOR_EMAIL || "doctor@example.com",
  role: "doctor" as UserRole,
  status: "active",
  phone: "{{DEFAULT_COUNTRY_CODE}} 172 3456789",
  phone_verified: true,
  two_factor_enabled: false,
  two_factor_secret: null,
  stripe_customer_id: null,
  language: "en",
  notification_email: true,
  notification_sms: true,
  dark_mode: false,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  last_login_at: new Date().toISOString(),
};

export const DEMO_ADMIN_USER: User = {
  id: "00000000-0000-0000-0000-000000000004",
  email: import.meta.env.VITE_ADMIN_EMAIL || "admin@example.com",
  role: "admin" as UserRole,
  status: "active",
  phone: "{{DEFAULT_COUNTRY_CODE}} 176 7890123",
  phone_verified: true,
  two_factor_enabled: false,
  two_factor_secret: null,
  stripe_customer_id: null,
  language: "en",
  notification_email: true,
  notification_sms: true,
  dark_mode: false,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  last_login_at: new Date().toISOString(),
};

export const DEMO_PATIENT_PROFILE: PatientProfile = {
  id: "00000000-0000-0000-0000-000000000001",
  user_id: "00000000-0000-0000-0000-000000000001",
  first_name: "Demo",
  last_name: "Patient",
  date_of_birth: "1980-01-15",
  gender: "male",
  address: null,
  city: null,
  postal_code: null,
  country: null,
  avatar_url: null,
  medical_id: null,
  allergies: [],
  medical_history: [],
  emergency_contact_name: null,
  emergency_contact_phone: null,
  emergency_contact_relationship: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

// ============================================
// Demo Helper Functions
// ============================================

export const getDemoUser = (
  userType: string,
): { user: User; profile: PatientProfile | null } => {
  switch (userType) {
    case "doctor":
      return { user: DEMO_DOCTOR_USER, profile: null };
    case "admin":
      return { user: DEMO_ADMIN_USER, profile: null };
    case "patient":
      return { user: DEMO_PATIENT_USER, profile: null };
    default:
      return { user: DEMO_USER, profile: DEMO_PATIENT_PROFILE };
  }
};

export const getDemoUserByEmail = (email: string) => {
  if (email === (import.meta.env.VITE_DEMO_EMAIL || "")) {
    return {
      user: DEMO_USER,
      role: "patient" as UserRole,
      profile: DEMO_PATIENT_PROFILE,
    };
  }
  if (email === (import.meta.env.VITE_PATIENT_EMAIL || "")) {
    return {
      user: DEMO_PATIENT_USER,
      role: "patient" as UserRole,
      profile: null,
    };
  }
  if (email === (import.meta.env.VITE_DOCTOR_EMAIL || "")) {
    return {
      user: DEMO_DOCTOR_USER,
      role: "doctor" as UserRole,
      profile: null,
    };
  }
  if (email === (import.meta.env.VITE_ADMIN_EMAIL || "")) {
    return { user: DEMO_ADMIN_USER, role: "admin" as UserRole, profile: null };
  }
  return null;
};

const DEMO_EMAILS = new Set([
  import.meta.env.VITE_DEMO_EMAIL || "",
  import.meta.env.VITE_PATIENT_EMAIL || "",
  import.meta.env.VITE_DOCTOR_EMAIL || "",
  import.meta.env.VITE_ADMIN_EMAIL || "",
]);

/** Check if credentials match any demo account (disabled in production) */
export const isDemoCredentials = (email: string, _password: string): boolean =>
  import.meta.env.DEV && DEMO_EMAILS.has(email);

/** Passkey localStorage keys */
export const PASSKEY_REFRESH_TOKEN_KEY = "{{APP_SLUG}}-passkey-refresh-token";
export const PASSKEY_SESSION_EXPIRY_KEY = "{{APP_SLUG}}-passkey-session-expiry";
