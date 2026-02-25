/**
 * Auth Context Types
 *
 * Shared types for the split auth context system.
 * Three contexts: AuthState (read-only), AuthActions (operations), Profile (data).
 */

import type { Session, User as SupabaseAuthUser } from "@supabase/supabase-js";

// ============================================
// Core Types
// ============================================

export type UserRole = "patient" | "doctor" | "admin";

export type UserStatus = "active" | "pending" | "suspended" | "inactive";

export interface User {
  id: string;
  email: string;
  phone: string | null;
  phone_verified: boolean;
  role: UserRole;
  status: UserStatus;
  language: string;
  notification_email: boolean;
  notification_sms: boolean;
  dark_mode: boolean;
  two_factor_enabled: boolean;
  two_factor_secret: string | null;
  stripe_customer_id: string | null;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PatientProfile {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  gender: string | null;
  address: string | null;
  city: string | null;
  postal_code: string | null;
  country: string | null;
  avatar_url: string | null;
  medical_id: string | null;
  allergies: string[];
  medical_history: string[];
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  emergency_contact_relationship: string | null;
  created_at: string;
  updated_at: string;
}

export interface DoctorProfile {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  title: string | null;
  specialty: string | null;
  license_number: string;
  license_country: string | null;
  license_format_valid: boolean;
  bio: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

// ============================================
// Context State Types
// ============================================

/**
 * Auth State - Read-only authentication state
 * Subscribe to this context for user/session info
 */
export interface AuthState {
  user: User | null;
  session: Session | null;
  role: UserRole | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

/**
 * Auth Actions - Authentication operations
 * Subscribe to this context for sign in/out operations
 */
export interface AuthActions {
  signIn: (email: string, password: string) => Promise<UserRole>;
  signUp: (data: SignUpData) => Promise<SignUpResult | undefined>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  refreshUser: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithApple: () => Promise<void>;
}

/**
 * Profile State - User profile data
 * Subscribe to this context for patient/doctor profiles
 */
export interface ProfileState {
  patientProfile: PatientProfile | null;
  doctorProfile: DoctorProfile | null;
}

/**
 * Combined Auth Context Value - For backward compatibility
 * This maintains the existing useAuth() hook interface
 */
export interface AuthContextValue
  extends AuthState,
    ProfileState,
    AuthActions {}

/**
 * Sign Up Data
 */
export interface SignUpData {
  email: string;
  password: string;
  role: UserRole;
  firstName: string;
  lastName: string;
  phone?: string;
  licenseNumber?: string;
  licenseCountry?: string;
  licenseFormatValid?: boolean;
  dateOfBirth?: string; // 'YYYY-MM-DD' format
  gender?: string;
}

/**
 * Sign Up Result
 */
export interface SignUpResult {
  user: { id: string } | null;
}

/**
 * Map Supabase auth user to local User type
 */
export type MapAuthUserFn = (
  authUser: SupabaseAuthUser,
  dbStatus?: UserStatus,
) => User;
