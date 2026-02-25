/**
 * useMfa - Custom hook for MFA/TOTP enrollment and verification
 *
 * Handles Supabase MFA enrollment, verification, and unenrollment.
 * Includes ghost factor fix: uses unique friendlyName per enroll attempt
 * to avoid 422 errors from unverified leftover factors.
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { supabase } from "@/lib/supabase";

export interface MfaFactor {
  id: string;
  friendly_name: string | null;
  factor_type: "totp";
  status: "verified" | "unverified";
  created_at: string;
  updated_at: string;
}

export interface UseMfaReturn {
  // State
  isEnrolling: boolean;
  isVerifying: boolean;
  isUnenrolling: boolean;
  qrCodeUri: string | null;
  totpSecret: string | null;
  factors: MfaFactor[];
  error: string | null;

  // Actions
  startEnrollment: () => Promise<void>;
  verifyEnrollment: (code: string) => Promise<boolean>;
  unenrollFactor: (factorId: string) => Promise<boolean>;
  loadFactors: () => Promise<void>;
}

export function useMfa(): UseMfaReturn {
  const [isEnrolling, setIsEnrolling] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isUnenrolling, setIsUnenrolling] = useState(false);
  const [qrCodeUri, setQrCodeUri] = useState<string | null>(null);
  const [totpSecret, setTotpSecret] = useState<string | null>(null);
  const [factors, setFactors] = useState<MfaFactor[]>([]);
  const [error, setError] = useState<string | null>(null);

  const currentFactorIdRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadFactors = useCallback(async () => {
    try {
      const { data, error: listError } =
        await supabase.auth.mfa.listFactors();
      if (listError) throw listError;
      if (!isMountedRef.current) return;

      // Only show verified factors to the user
      const verified = (data?.totp || []).filter(
        (f) => f.status === "verified",
      ) as MfaFactor[];
      setFactors(verified);
    } catch (err) {
      if (isMountedRef.current) {
        setError(err instanceof Error ? err.message : "Failed to load factors");
      }
    }
  }, []);

  // Load factors on mount
  useEffect(() => {
    loadFactors();
  }, [loadFactors]);

  const startEnrollment = useCallback(async () => {
    setIsEnrolling(true);
    setError(null);
    setQrCodeUri(null);
    setTotpSecret(null);

    try {
      // Ghost factor fix: use unique friendlyName per enroll attempt.
      // This prevents 422 errors when previous enrollment was abandoned
      // leaving an unverified factor with the same name.
      const friendlyName = `{{APP_SLUG}}-${Date.now()}`;

      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName,
      });

      if (enrollError) throw enrollError;
      if (!isMountedRef.current) return;

      currentFactorIdRef.current = data.id;
      setQrCodeUri(data.totp.qr_code);
      setTotpSecret(data.totp.secret);
    } catch (err) {
      if (isMountedRef.current) {
        setError(
          err instanceof Error ? err.message : "Failed to start enrollment",
        );
      }
    } finally {
      if (isMountedRef.current) setIsEnrolling(false);
    }
  }, []);

  const verifyEnrollment = useCallback(async (code: string): Promise<boolean> => {
    if (!currentFactorIdRef.current) {
      setError("No active enrollment");
      return false;
    }

    setIsVerifying(true);
    setError(null);

    try {
      const { data: challengeData, error: challengeError } =
        await supabase.auth.mfa.challenge({
          factorId: currentFactorIdRef.current,
        });

      if (challengeError) throw challengeError;

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: currentFactorIdRef.current,
        challengeId: challengeData.id,
        code,
      });

      if (verifyError) throw verifyError;
      if (!isMountedRef.current) return false;

      // Clear enrollment state
      setQrCodeUri(null);
      setTotpSecret(null);
      currentFactorIdRef.current = null;

      // Refresh factor list
      await loadFactors();
      return true;
    } catch (err) {
      if (isMountedRef.current) {
        setError(
          err instanceof Error ? err.message : "Verification failed",
        );
      }
      return false;
    } finally {
      if (isMountedRef.current) setIsVerifying(false);
    }
  }, [loadFactors]);

  const unenrollFactor = useCallback(async (factorId: string): Promise<boolean> => {
    setIsUnenrolling(true);
    setError(null);

    try {
      const { error: unenrollError } = await supabase.auth.mfa.unenroll({
        factorId,
      });

      if (unenrollError) throw unenrollError;
      if (!isMountedRef.current) return false;

      await loadFactors();
      return true;
    } catch (err) {
      if (isMountedRef.current) {
        setError(
          err instanceof Error ? err.message : "Failed to remove factor",
        );
      }
      return false;
    } finally {
      if (isMountedRef.current) setIsUnenrolling(false);
    }
  }, [loadFactors]);

  return {
    isEnrolling,
    isVerifying,
    isUnenrolling,
    qrCodeUri,
    totpSecret,
    factors,
    error,
    startEnrollment,
    verifyEnrollment,
    unenrollFactor,
    loadFactors,
  };
}
