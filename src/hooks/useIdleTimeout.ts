/**
 * Idle Timeout Hook
 *
 * HIPAA-compliant session timeout that:
 * - Shows warning dialog 2 minutes before timeout
 * - Counts down remaining seconds
 * - Signs user out on timeout
 * - Handles tab visibility changes (catches "went idle while hidden")
 * - Debounces activity events (max 1 reset per second)
 * - Disabled in demo mode and E2E tests
 *
 * Usage in SharedLayout:
 *   const { showWarning, remainingSeconds, dismissWarning } = useIdleTimeout({
 *     onTimeout: () => signOut(),
 *     timeoutMs: 20 * 60 * 1000,   // 20 minutes
 *     warningBeforeMs: 2 * 60 * 1000, // 2 minute warning
 *   });
 */

import { useEffect, useRef, useState, useCallback } from "react";
import { authStateManager } from "@/lib/auth-state-manager";

const IDLE_TIMEOUT_MS = 20 * 60 * 1000; // 20 minutes
const WARNING_BEFORE_MS = 2 * 60 * 1000; // 2 minutes before timeout
const DEBOUNCE_MS = 1000; // max 1 reset per second

const ACTIVITY_EVENTS = [
  "mousemove",
  "mousedown",
  "keydown",
  "touchstart",
  "scroll",
] as const;

interface UseIdleTimeoutOptions {
  onTimeout: () => void;
  timeoutMs?: number;
  warningBeforeMs?: number;
}

interface UseIdleTimeoutReturn {
  showWarning: boolean;
  remainingSeconds: number;
  resetTimer: () => void;
  dismissWarning: () => void;
}

function isDisabled(): boolean {
  if (authStateManager.isDemoMode()) return true;
  try {
    if (localStorage.getItem("{{APP_SLUG}}-idle-timeout-disabled") === "true")
      return true;
  } catch {
    // localStorage not available
  }
  return false;
}

export function useIdleTimeout({
  onTimeout,
  timeoutMs = IDLE_TIMEOUT_MS,
  warningBeforeMs = WARNING_BEFORE_MS,
}: UseIdleTimeoutOptions): UseIdleTimeoutReturn {
  const [showWarning, setShowWarning] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(
    Math.floor(warningBeforeMs / 1000),
  );

  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const onTimeoutRef = useRef(onTimeout);

  onTimeoutRef.current = onTimeout;

  const clearAllTimers = useCallback(() => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (warningTimerRef.current) {
      clearTimeout(warningTimerRef.current);
      warningTimerRef.current = null;
    }
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
  }, []);

  const startCountdown = useCallback(() => {
    const totalSeconds = Math.floor(warningBeforeMs / 1000);
    setRemainingSeconds(totalSeconds);
    setShowWarning(true);

    let secondsLeft = totalSeconds;
    countdownRef.current = setInterval(() => {
      secondsLeft -= 1;
      setRemainingSeconds(secondsLeft);
      if (secondsLeft <= 0) {
        clearInterval(countdownRef.current!);
        countdownRef.current = null;
        onTimeoutRef.current();
      }
    }, 1000);
  }, [warningBeforeMs]);

  const startTimers = useCallback(() => {
    clearAllTimers();

    const warningAt = timeoutMs - warningBeforeMs;

    warningTimerRef.current = setTimeout(() => {
      startCountdown();
    }, warningAt);

    idleTimerRef.current = setTimeout(() => {
      clearAllTimers();
      onTimeoutRef.current();
    }, timeoutMs);
  }, [timeoutMs, warningBeforeMs, clearAllTimers, startCountdown]);

  const resetTimer = useCallback(() => {
    setShowWarning(false);
    setRemainingSeconds(Math.floor(warningBeforeMs / 1000));
    startTimers();
  }, [warningBeforeMs, startTimers]);

  const dismissWarning = useCallback(() => {
    resetTimer();
  }, [resetTimer]);

  useEffect(() => {
    if (isDisabled()) return;

    startTimers();

    const handleActivity = () => {
      const now = Date.now();
      if (now - lastActivityRef.current < DEBOUNCE_MS) return;
      lastActivityRef.current = now;

      // Don't reset if warning is showing -- user must click button
      if (showWarning) return;

      startTimers();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") return;

      const elapsed = Date.now() - lastActivityRef.current;
      if (elapsed >= timeoutMs) {
        clearAllTimers();
        onTimeoutRef.current();
      } else if (elapsed >= timeoutMs - warningBeforeMs) {
        if (!showWarning) {
          const remainingMs = timeoutMs - elapsed;
          setRemainingSeconds(Math.ceil(remainingMs / 1000));
          setShowWarning(true);

          if (countdownRef.current) clearInterval(countdownRef.current);
          let secondsLeft = Math.ceil(remainingMs / 1000);
          countdownRef.current = setInterval(() => {
            secondsLeft -= 1;
            setRemainingSeconds(secondsLeft);
            if (secondsLeft <= 0) {
              clearInterval(countdownRef.current!);
              countdownRef.current = null;
              onTimeoutRef.current();
            }
          }, 1000);
        }
      } else {
        lastActivityRef.current = Date.now();
        startTimers();
      }
    };

    const options: AddEventListenerOptions = { passive: true };
    ACTIVITY_EVENTS.forEach((event) => {
      document.addEventListener(event, handleActivity, options);
    });
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearAllTimers();
      ACTIVITY_EVENTS.forEach((event) => {
        document.removeEventListener(event, handleActivity);
      });
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [showWarning, timeoutMs, warningBeforeMs, clearAllTimers, startTimers]);

  return { showWarning, remainingSeconds, resetTimer, dismissWarning };
}
