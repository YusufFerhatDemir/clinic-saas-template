/**
 * Auth Service - API layer for authentication operations
 *
 * Wraps Supabase Auth with:
 * - Timeout protection on signIn (8s)
 * - OAuth flow management (Google, Apple) with timestamp/nonce validation
 * - Phone verification (updateUser -> signInWithOtp fallback strategy)
 * - MFA (TOTP) enrollment with unique friendlyName to avoid ghost factor 422
 * - Fire-and-forget last_login_at tracking
 */

import { supabase } from "@/lib/supabase";
import type { UserRole } from "@/contexts/auth/types";
import type { Session } from "@supabase/supabase-js";
import {
  initiateOAuthFlow,
  getValidOAuthFlow,
  clearOAuthFlow,
} from "@/lib/oauth-flow";
import { syncRoleSources } from "@/lib/role-resolution";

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
  dateOfBirth?: string;
  gender?: string;
}

export interface SignInData {
  email: string;
  password: string;
}

export const authService = {
  /**
   * Sign up a new user
   * Profile creation is handled by the database trigger (handle_new_user)
   */
  async signUp({
    email,
    password,
    role,
    firstName,
    lastName,
    phone,
    licenseNumber,
    licenseCountry,
    licenseFormatValid,
    dateOfBirth,
    gender,
  }: SignUpData) {
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/verify-email`,
        data: {
          role,
          first_name: firstName,
          last_name: lastName,
          license_number: licenseNumber,
          license_country: licenseCountry,
          license_format_valid: licenseFormatValid,
          date_of_birth: dateOfBirth,
          gender,
        },
      },
    });

    if (authError) {
      if (authError.message?.includes("Database error")) {
        throw new Error(
          "Registration failed. Please try again or contact support if the issue persists.",
        );
      }
      if (authError.message?.includes("already registered")) {
        throw new Error(
          "This email is already registered. Please login or use a different email.",
        );
      }
      throw authError;
    }
    if (!authData.user) throw new Error("Sign up failed - no user returned");

    // Update phone if provided (after trigger completes)
    if (phone) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await supabase.from("users").update({ phone }).eq("id", authData.user.id);
    }

    return authData;
  },

  /**
   * Sign in with email and password (8s timeout)
   */
  async signIn({ email, password }: SignInData) {
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(
        () => reject(new Error("Login request timed out. Please try again.")),
        8000,
      );
    });

    const authPromise = supabase.auth.signInWithPassword({ email, password });
    const { data, error } = await Promise.race([authPromise, timeoutPromise]);

    if (error) throw error;

    // Update last login (fire-and-forget)
    if (data.user) {
      void (async () => {
        try {
          await supabase
            .from("users")
            .update({ last_login_at: new Date().toISOString() })
            .eq("id", data.user.id);
        } catch {
          // Silent failure for non-critical operation
        }
      })();
    }

    return data;
  },

  async signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },

  async getSession() {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session;
  },

  async resetPassword(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  },

  /**
   * Verify current password by re-authenticating.
   * Security measure to prevent unauthorized password changes
   * when a session is hijacked or device is left unlocked.
   */
  async verifyCurrentPassword(currentPassword: string): Promise<boolean> {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user?.email) {
      const { authStateManager } = await import("@/lib/auth-state-manager");
      if (authStateManager.isDemoMode()) {
        if (import.meta.env.DEV) return true;
        throw new Error("Demo mode not available in production");
      }
      throw new Error("No authenticated user found");
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });

    return !error;
  },

  /**
   * Check if current user signed up via OAuth (Google/Apple).
   * OAuth users don't have a password set by default.
   */
  async isOAuthUser(): Promise<boolean> {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;
    const provider = user.app_metadata?.provider;
    return provider === "google" || provider === "apple";
  },

  async updatePassword(newPassword: string) {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  },

  /**
   * Send phone verification code via Supabase Auth native phone OTP.
   * Strategy: updateUser first (triggers phone_change OTP).
   * If it fails, fall back to signInWithOtp.
   */
  async sendPhoneVerification(phone: string) {
    const { data, error } = await supabase.auth.updateUser({ phone });

    if (!error && data?.user) {
      const currentPhone = data.user.phone;
      const phoneChange = data.user.user_metadata?.phone_change;
      if (phoneChange || currentPhone !== phone.replace(/[^\d]/g, "")) {
        return;
      }
    }

    const { error: otpError } = await supabase.auth.signInWithOtp({ phone });
    if (otpError) throw otpError;
  },

  /**
   * Verify phone with OTP code.
   * Tries phone_change type first, falls back to sms type.
   */
  async verifyPhone(phone: string, token: string) {
    const { data, error } = await supabase.auth.verifyOtp({
      phone,
      token,
      type: "phone_change",
    });

    const verifyResult = error
      ? await supabase.auth.verifyOtp({ phone, token, type: "sms" })
      : { data, error: null };

    if (verifyResult.error) throw verifyResult.error;

    const user =
      verifyResult.data.user ||
      (await supabase.auth.getUser()).data.user;
    if (user) {
      await supabase
        .from("users")
        .update({ phone, phone_verified: true })
        .eq("id", user.id);
    }

    return verifyResult.data;
  },

  /**
   * Enable 2FA (TOTP). Uses unique friendlyName per attempt to avoid
   * Supabase 422 conflict with ghost factors from abandoned enrollments.
   */
  async enableTwoFactor() {
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: `{{APP_SLUG}}-${Date.now()}`,
    });
    if (error) throw error;
    return data;
  },

  async verifyTwoFactorSetup(factorId: string, code: string) {
    const { data, error } = await supabase.auth.mfa.challengeAndVerify({
      factorId,
      code,
    });
    if (error) throw error;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from("users")
        .update({ two_factor_enabled: true })
        .eq("id", user.id);
    }

    return data;
  },

  async disableTwoFactor(factorId: string) {
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    if (error) throw error;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from("users")
        .update({ two_factor_enabled: false })
        .eq("id", user.id);
    }
  },

  async getEnrolledFactors() {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) throw error;
    return data.totp.filter((f) => f.status === "verified");
  },

  /**
   * Sign in with Google OAuth
   */
  async signInWithGoogle(role: UserRole = "patient") {
    initiateOAuthFlow(role);

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
        skipBrowserRedirect: false,
      },
    });
    if (error) throw error;
    return data;
  },

  /**
   * Sign in with Apple OAuth
   */
  async signInWithApple(role: UserRole = "patient") {
    initiateOAuthFlow(role);

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "apple",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) throw error;
    return data;
  },

  /**
   * Process OAuth callback - set role from localStorage with validation.
   * ONLY call from AuthCallback.tsx. Validates timestamp/nonce to prevent stale data.
   */
  async processOAuthCallback(): Promise<{
    role: UserRole | null;
    success: boolean;
    isNewUser: boolean;
  }> {
    const oauthFlow = getValidOAuthFlow();
    if (!oauthFlow) {
      return { role: null, success: false, isNewUser: false };
    }

    const { role } = oauthFlow;
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      clearOAuthFlow();
      return { role: null, success: false, isNewUser: false };
    }

    const createdAt = new Date(user.created_at).getTime();
    const isNewUser = Date.now() - createdAt < 30000;

    try {
      const syncResult = await syncRoleSources(user.id, role);

      // Fix profile table for new OAuth users who selected non-patient role
      if (isNewUser && role !== "patient") {
        const firstName =
          user.user_metadata?.given_name ||
          user.user_metadata?.first_name ||
          user.user_metadata?.name?.split(" ")[0] ||
          "";
        const lastName =
          user.user_metadata?.family_name ||
          user.user_metadata?.last_name ||
          user.user_metadata?.name?.split(" ").slice(1).join(" ") ||
          "";

        await supabase.from("patient_profiles").delete().eq("user_id", user.id);

        if (role === "doctor") {
          await supabase.from("doctor_profiles").insert({
            user_id: user.id,
            first_name: firstName,
            last_name: lastName,
            license_number: "",
            license_format_valid: false,
          });
        }
      }

      clearOAuthFlow();
      return { role, success: syncResult.success, isNewUser };
    } catch {
      clearOAuthFlow();
      return { role, success: false, isNewUser };
    }
  },

  /**
   * Update user preferences
   */
  async updatePreferences(preferences: {
    language?: string;
    notification_email?: boolean;
    notification_sms?: boolean;
    dark_mode?: boolean;
  }) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");

    const { error } = await supabase
      .from("users")
      .update(preferences)
      .eq("id", user.id);

    if (error) throw error;
  },

  /**
   * Subscribe to auth state changes
   */
  onAuthStateChange(
    callback: (event: string, session: Session | null) => void,
  ) {
    return supabase.auth.onAuthStateChange(callback);
  },
};
