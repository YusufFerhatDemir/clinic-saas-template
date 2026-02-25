// App configuration
export const APP_CONFIG = {
  mode: import.meta.env.VITE_APP_ENV || "production",
  name: "{{CLINIC_NAME}} Patient Portal",
  version: "1.0.0",
  features: {
    localData: false,
    serverAPI: true,
    supabase: true,
    stripe: true,
    video: true,
  },
  supabase: {
    url: import.meta.env.VITE_SUPABASE_URL,
    anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY,
  },
  stripe: {
    publishableKey: import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY,
  },
  daily: {
    // API key is server-side only (Edge Function), never exposed to client
  },
  sentry: {
    dsn: import.meta.env.VITE_SENTRY_DSN,
  },
  defaultLanguage: "en",
  supportedLanguages: ["en"],
};

// Feature flags type
export interface FeatureFlags {
  TWO_FACTOR_AUTH: boolean;
  PASSKEY_AUTH: boolean;
  VIDEO_CALLS: boolean;
  SMS_NOTIFICATIONS: boolean;
  EMAIL_NOTIFICATIONS: boolean;
  DEVICE_SYNC: boolean;
  DARK_MODE: boolean;
  PWA: boolean;
  PHI_ACCESS_LOGGING: boolean;
}

// Default feature flags (static fallback when DB is unreachable)
export const DEFAULT_FEATURES: FeatureFlags = {
  TWO_FACTOR_AUTH: true,
  PASSKEY_AUTH: true,
  VIDEO_CALLS: true,
  SMS_NOTIFICATIONS: true,
  EMAIL_NOTIFICATIONS: true,
  DEVICE_SYNC: true,
  DARK_MODE: true,
  PWA: true,
  PHI_ACCESS_LOGGING: true,
};

// Re-export DEFAULT_FEATURES as FEATURES for backward compatibility
export const FEATURES = DEFAULT_FEATURES;

// Role-based access configuration
export const ROLES = {
  PATIENT: "patient",
  DOCTOR: "doctor",
  ADMIN: "admin",
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

// Route access by role
export const ROLE_ACCESS = {
  patient: [
    "/dashboard",
    "/profile",
    "/treatments",
    "/vitals",
    "/payments",
    "/appointments",
    "/communication",
    "/legal",
    "/settings",
  ],
  doctor: [
    "/doctor/dashboard",
    "/doctor/patients",
    "/doctor/calendar",
    "/doctor/appointments",
    "/doctor/video",
    "/doctor/notes",
    "/doctor/prescriptions",
    "/doctor/settings",
  ],
  admin: [
    "/admin/dashboard",
    "/admin/users",
    "/admin/doctors",
    "/admin/approvals",
    "/admin/financial",
    "/admin/audit",
    "/admin/support",
    "/admin/settings",
    "/admin/content",
  ],
} as const;
