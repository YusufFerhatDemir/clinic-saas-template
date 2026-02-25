import { useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "{{APP_SLUG}}-otp-countdown";

/**
 * OTP countdown timer with localStorage persistence (survives refresh).
 *
 * @example
 * const { secondsLeft, canResend, startCountdown } = useOtpCountdown(60);
 * // secondsLeft: 45
 * // canResend: false
 * // startCountdown() — reset to 60s
 */
export function useOtpCountdown(durationSeconds: number = 60) {
  const [secondsLeft, setSecondsLeft] = useState(0);

  // Initialize from localStorage (resume after refresh)
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const expiryTime = parseInt(stored, 10);
        const remaining = Math.ceil((expiryTime - Date.now()) / 1000);
        if (remaining > 0) {
          setSecondsLeft(remaining);
        } else {
          localStorage.removeItem(STORAGE_KEY);
        }
      }
    } catch {
      // localStorage not available
    }
  }, []);

  // Countdown interval
  useEffect(() => {
    if (secondsLeft <= 0) return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          try {
            localStorage.removeItem(STORAGE_KEY);
          } catch {
            // Ignore
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [secondsLeft]);

  const startCountdown = useCallback(() => {
    const expiryTime = Date.now() + durationSeconds * 1000;
    try {
      localStorage.setItem(STORAGE_KEY, expiryTime.toString());
    } catch {
      // Ignore
    }
    setSecondsLeft(durationSeconds);
  }, [durationSeconds]);

  return {
    secondsLeft,
    canResend: secondsLeft === 0,
    startCountdown,
  };
}
