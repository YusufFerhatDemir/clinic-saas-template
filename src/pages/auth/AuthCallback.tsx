/**
 * OAuth Callback Handler
 *
 * SINGLE POINT of OAuth processing. Handles redirects from Google/Apple.
 *
 * Security Architecture:
 * 1. Validates OAuth flow via timestamp/nonce (prevents stale data attacks)
 * 2. Polls for session establishment with timeout (10s)
 * 3. Applies role ONLY for valid OAuth flows
 * 4. Clears localStorage ONLY after successful database update
 *
 * This is the ONLY place where processOAuthCallback() should be called.
 */

import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router";
import { supabase } from "@/lib/supabase";
import { authService } from "@/services/api/auth";
import {
  getValidOAuthFlow,
  clearOAuthFlow,
  isOAuthCallbackRoute,
} from "@/lib/oauth-flow";
import { resolveUserRole } from "@/lib/role-resolution";
import type { UserRole } from "@/contexts/auth/types";
import type { Session } from "@supabase/supabase-js";

type CallbackStatus =
  | "initializing"
  | "waiting_session"
  | "processing"
  | "success"
  | "error";

interface StatusMessage {
  title: string;
  description: string;
}

const STATUS_MESSAGES: Record<CallbackStatus, StatusMessage> = {
  initializing: {
    title: "Initializing...",
    description: "Setting up your authentication.",
  },
  waiting_session: {
    title: "Establishing session...",
    description: "Waiting for authentication to complete.",
  },
  processing: {
    title: "Completing sign in...",
    description: "Please wait while we set up your account.",
  },
  success: {
    title: "Success!",
    description: "Redirecting to your dashboard...",
  },
  error: {
    title: "Authentication failed",
    description: "Redirecting to login...",
  },
};

const SESSION_POLL_INTERVAL_MS = 500;
const SESSION_POLL_TIMEOUT_MS = 10000;

export function AuthCallback() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<CallbackStatus>("initializing");
  const [error, setError] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isOAuthCallbackRoute()) {
      navigate("/login", { replace: true });
      return;
    }

    const handleCallback = async () => {
      try {
        // Step 1: Validate OAuth flow
        const oauthFlow = getValidOAuthFlow();
        if (!oauthFlow) {
          if (!isMountedRef.current) return;
          setStatus("error");
          setError("Session expired. Please try signing in again.");
          setTimeout(() => {
            if (isMountedRef.current) {
              navigate("/login", { replace: true });
            }
          }, 2000);
          return;
        }

        // Step 2: Wait for session establishment
        if (!isMountedRef.current) return;
        setStatus("waiting_session");
        const session = await waitForSession();

        if (!isMountedRef.current) return;

        if (!session) {
          setStatus("error");
          setError("Authentication timed out. Please try again.");
          clearOAuthFlow();
          setTimeout(() => {
            if (isMountedRef.current) navigate("/login", { replace: true });
          }, 3000);
          return;
        }

        // Step 3: Process OAuth callback (apply role)
        if (!isMountedRef.current) return;
        setStatus("processing");
        const result = await authService.processOAuthCallback();

        if (!isMountedRef.current) return;

        // Step 4: Determine final role and redirect
        let finalRole: UserRole;

        if (result.success && result.role) {
          finalRole = result.role;
        } else {
          const resolved = await resolveUserRole(session.user.id);
          if (!isMountedRef.current) return;
          finalRole = resolved.role;
        }

        if (!isMountedRef.current) return;
        setStatus("success");

        await new Promise((resolve) => setTimeout(resolve, 500));
        if (!isMountedRef.current) return;

        const dashboards: Record<UserRole, string> = {
          patient: "/dashboard",
          doctor: "/doctor/dashboard",
          admin: "/admin/dashboard",
        };

        window.location.href = dashboards[finalRole] || "/dashboard";
      } catch (err) {
        if (!isMountedRef.current) return;
        setStatus("error");
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong. Please try again.",
        );
        clearOAuthFlow();
        setTimeout(() => {
          if (isMountedRef.current) navigate("/login", { replace: true });
        }, 3000);
      }
    };

    handleCallback();
  }, [navigate]);

  async function waitForSession(): Promise<Session | null> {
    const startTime = Date.now();

    while (Date.now() - startTime < SESSION_POLL_TIMEOUT_MS) {
      if (!isMountedRef.current) return null;

      const { data } = await supabase.auth.getSession();
      if (data.session) return data.session;

      await new Promise((resolve) => {
        const timeoutId = setTimeout(resolve, SESSION_POLL_INTERVAL_MS);
        if (!isMountedRef.current) {
          clearTimeout(timeoutId);
          resolve(undefined);
        }
      });
    }

    return null;
  }

  const currentStatus = STATUS_MESSAGES[status];
  const isError = status === "error";
  const isSuccess = status === "success";

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-muted to-muted/80">
      <div className="text-center space-y-4 p-8 max-w-md">
        {/* Status Icon */}
        <div className="flex justify-center">
          {isError ? (
            <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center">
              <span className="text-destructive text-xl">!</span>
            </div>
          ) : isSuccess ? (
            <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
              <span className="text-green-600 text-xl">&#10003;</span>
            </div>
          ) : (
            <div className="w-12 h-12 border-4 border-[{{BRAND_PRIMARY_COLOR}}] border-t-transparent rounded-full animate-spin" />
          )}
        </div>

        <p
          className={`text-lg font-medium ${
            isError
              ? "text-destructive"
              : isSuccess
                ? "text-green-700 dark:text-green-300"
                : "text-foreground"
          }`}
        >
          {currentStatus.title}
        </p>

        <p className="text-muted-foreground text-sm">
          {error || currentStatus.description}
        </p>

        {/* Progress indicator */}
        {!isError && !isSuccess && (
          <div className="flex justify-center gap-1.5 pt-2">
            {["initializing", "waiting_session", "processing"].map(
              (step, i) => (
                <div
                  key={step}
                  className={`w-2 h-2 rounded-full transition-colors duration-300 ${
                    ["initializing", "waiting_session", "processing"].indexOf(
                      status,
                    ) >= i
                      ? "bg-[{{BRAND_PRIMARY_COLOR}}]"
                      : "bg-muted"
                  }`}
                />
              ),
            )}
          </div>
        )}
      </div>
    </div>
  );
}
