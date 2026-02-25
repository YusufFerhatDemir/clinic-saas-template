/**
 * usePasskeyLogin - Custom hook for passkey login authentication flow
 *
 * Handles WebAuthn authentication ceremony, token refresh timer,
 * visibility/online event listeners, and error handling.
 */

import { useState, useEffect, useCallback, useRef } from "react";
import {
  browserSupportsWebAuthn,
  startAuthentication,
} from "@simplewebauthn/browser";
import type { PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/browser";
import { passkeyService } from "@/services/api/passkey";
import { useAuthActions } from "@/contexts/auth/AuthActionsContext";
import { toast } from "sonner";
import { TranslationService } from "@/services/translations";

const PASSKEY_REFRESH_TOKEN_KEY = "{{APP_SLUG}}-passkey-refresh-token";
const PASSKEY_SESSION_EXPIRY_KEY = "{{APP_SLUG}}-passkey-session-expiry";

interface PasskeySession {
  refresh_token: string;
  expires_at: number;
}

export interface UsePasskeyLoginReturn {
  isSupported: boolean;
  isEnabled: boolean;
  isAuthenticating: boolean;
  authenticate: (email?: string) => Promise<{ success: boolean; role?: string }>;
}

export function usePasskeyLogin(): UsePasskeyLoginReturn {
  const [isSupported] = useState(() => browserSupportsWebAuthn());
  const [isEnabled, setIsEnabled] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [passkeySession, setPasskeySession] = useState<PasskeySession | null>(null);

  const { signInWithPasskey } = useAuthActions();
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  // Check admin setting on mount
  useEffect(() => {
    if (!isSupported) return;
    passkeyService.isPasskeyEnabled()
      .then((enabled) => { if (isMountedRef.current) setIsEnabled(enabled); })
      .catch(() => { /* Fail closed */ });
  }, [isSupported]);

  // Restore passkey session from localStorage
  useEffect(() => {
    const storedToken = localStorage.getItem(PASSKEY_REFRESH_TOKEN_KEY);
    const storedExpiry = localStorage.getItem(PASSKEY_SESSION_EXPIRY_KEY);
    if (storedToken && storedExpiry) {
      const expiresAt = parseInt(storedExpiry, 10);
      if (expiresAt > Date.now() / 1000) {
        setPasskeySession({ refresh_token: storedToken, expires_at: expiresAt });
      } else {
        localStorage.removeItem(PASSKEY_REFRESH_TOKEN_KEY);
        localStorage.removeItem(PASSKEY_SESSION_EXPIRY_KEY);
      }
    }
  }, []);

  // Auto-refresh timer with visibility/online resilience
  useEffect(() => {
    if (!passkeySession) return;

    let refreshTimer: ReturnType<typeof setTimeout>;

    const refreshPasskeyToken = async () => {
      try {
        const result = await passkeyService.refreshToken(passkeySession.refresh_token);
        if (!isMountedRef.current) return;

        localStorage.setItem(PASSKEY_REFRESH_TOKEN_KEY, result.refresh_token);
        localStorage.setItem(PASSKEY_SESSION_EXPIRY_KEY, String(result.expires_at));
        setPasskeySession({ refresh_token: result.refresh_token, expires_at: result.expires_at });

        const { supabase } = await import("@/lib/supabase");
        await supabase.auth.setSession({
          access_token: result.access_token,
          refresh_token: result.refresh_token,
        });
      } catch {
        localStorage.removeItem(PASSKEY_REFRESH_TOKEN_KEY);
        localStorage.removeItem(PASSKEY_SESSION_EXPIRY_KEY);
        if (isMountedRef.current) setPasskeySession(null);
      }
    };

    const scheduleRefresh = () => {
      const expiresAt = passkeySession.expires_at * 1000;
      const refreshAt = expiresAt - 10 * 60 * 1000;
      const delay = refreshAt - Date.now();
      if (delay <= 0) { refreshPasskeyToken(); return; }
      refreshTimer = setTimeout(refreshPasskeyToken, delay);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        const expiresAt = passkeySession.expires_at * 1000;
        if (Date.now() >= expiresAt - 10 * 60 * 1000) refreshPasskeyToken();
      }
    };

    const handleOnline = () => {
      const expiresAt = passkeySession.expires_at * 1000;
      if (Date.now() >= expiresAt - 10 * 60 * 1000) refreshPasskeyToken();
    };

    scheduleRefresh();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("online", handleOnline);

    return () => {
      clearTimeout(refreshTimer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("online", handleOnline);
    };
  }, [passkeySession]);

  const authenticate = useCallback(
    async (email?: string): Promise<{ success: boolean; role?: string }> => {
      if (isAuthenticating) return { success: false };
      setIsAuthenticating(true);

      try {
        const options = await passkeyService.getAuthenticationOptions(email);

        let authResponse;
        try {
          authResponse = await startAuthentication({
            optionsJSON: options as PublicKeyCredentialRequestOptionsJSON,
          });
        } catch (err) {
          if (err instanceof Error) {
            switch (err.name) {
              case "NotAllowedError":
                toast.error(TranslationService.t("login.passkeyCancelled"));
                return { success: false };
              case "InvalidStateError":
                toast.error(TranslationService.t("login.passkeyNoPasskeys"));
                return { success: false };
              case "SecurityError":
                toast.error(TranslationService.t("login.passkeyNotSupported"));
                return { success: false };
              default:
                toast.error(TranslationService.t("login.passkeyFailed"));
                return { success: false };
            }
          }
          throw err;
        }

        const result = await passkeyService.verifyAuthentication(authResponse);
        if (!isMountedRef.current) return { success: false };

        if (!result.verified) {
          toast.error(TranslationService.t("login.passkeyFailed"));
          return { success: false };
        }

        localStorage.setItem(PASSKEY_REFRESH_TOKEN_KEY, result.refresh_token);
        localStorage.setItem(PASSKEY_SESSION_EXPIRY_KEY, String(result.expires_at));
        setPasskeySession({ refresh_token: result.refresh_token, expires_at: result.expires_at });

        const { role } = await signInWithPasskey(result);
        toast.success(TranslationService.t("login.passkeySuccess"));
        return { success: true, role };
      } catch (err: unknown) {
        if (!isMountedRef.current) return { success: false };
        toast.error(
          (err instanceof Error ? err.message : null) ||
            TranslationService.t("login.passkeyFailed"),
        );
        return { success: false };
      } finally {
        if (isMountedRef.current) setIsAuthenticating(false);
      }
    },
    [isAuthenticating, signInWithPasskey],
  );

  return { isSupported, isEnabled, isAuthenticating, authenticate };
}
