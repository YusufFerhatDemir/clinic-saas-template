type SentryModule = typeof import("@sentry/react");

let _sentry: SentryModule | null = null;

const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN;
const APP_ENV = import.meta.env.VITE_APP_ENV || "development";

/**
 * Check if error is a chunk/dynamic-import load failure.
 * These are handled by lazyWithRetry and do not need Sentry reporting.
 * Patterns synced with ErrorBoundary's isChunkLoadError check.
 */
function isChunkLoadError(message: string): boolean {
  const lowerMsg = message.toLowerCase();
  return (
    lowerMsg.includes("importing a module script failed") ||
    lowerMsg.includes("loading chunk") ||
    lowerMsg.includes("loading css chunk") ||
    lowerMsg.includes("dynamically imported module") ||
    lowerMsg.includes("failed to fetch dynamically imported module") ||
    lowerMsg.includes("error resolving module specifier")
  );
}

/**
 * Check if error is a network connectivity issue (user offline, DNS failure, etc.)
 * These are transient and not actionable bugs.
 */
function isNetworkError(error: Error): boolean {
  const message = error.message || "";
  const name = error.name || "";
  // Safari wraps fetch failures as "TypeError: Load failed" or Error wrapping TypeError
  return (
    (name === "TypeError" || message.startsWith("TypeError:")) &&
    (message === "Failed to fetch" ||
      message === "NetworkError when attempting to fetch resource." ||
      message === "Network request failed" ||
      message.includes("Load failed"))
  );
}

/**
 * Scrub PHI (emails, phone numbers) from strings before sending to Sentry.
 */
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_REGEX =
  /(\+?\d{1,4}[\s-]?)?\(?\d{1,4}\)?[\s-]?\d{1,4}[\s-]?\d{1,9}/g;

function scrubPhiFromString(str: string): string {
  if (!str) return str;
  return str
    .replace(EMAIL_REGEX, "[REDACTED_EMAIL]")
    .replace(PHONE_REGEX, "[REDACTED_PHONE]");
}

/**
 * Simple rate limiter to prevent the same error from flooding Sentry.
 * Key = error message fingerprint, Value = last sent timestamp.
 * Same error is sent at most once per RATE_LIMIT_MS.
 */
const RATE_LIMIT_MS = 5 * 60 * 1000; // 5 minutes
const _recentErrors = new Map<string, number>();

function isRateLimited(event: {
  message?: string;
  exception?: {
    values?: Array<{ type?: string; value?: string }>;
  };
}): boolean {
  const fingerprint =
    event.exception?.values?.[0]?.value || event.message || "unknown";
  const key = fingerprint.slice(0, 200); // Limit key length
  const now = Date.now();
  const lastSent = _recentErrors.get(key);

  if (lastSent && now - lastSent < RATE_LIMIT_MS) {
    return true; // Rate limited — skip
  }

  _recentErrors.set(key, now);

  // Prune old entries to prevent memory leak (keep max 100)
  if (_recentErrors.size > 100) {
    const cutoff = now - RATE_LIMIT_MS;
    for (const [k, v] of _recentErrors) {
      if (v < cutoff) _recentErrors.delete(k);
    }
  }

  return false;
}

/**
 * Initialize Sentry error tracking via dynamic import.
 * Only initializes in production or when DSN is provided.
 * Fire-and-forget — errors before Sentry loads are silently dropped.
 */
export async function initSentry() {
  if (!SENTRY_DSN) {
    return;
  }

  try {
    const Sentry = await import("@sentry/react");
    _sentry = Sentry;

    Sentry.init({
      dsn: SENTRY_DSN,
      environment: APP_ENV,

      // Performance Monitoring — 2% in production (reduced from 5%)
      tracesSampleRate: APP_ENV === "production" ? 0.02 : 1.0,

      // Session Replay — disabled baseline, 3% on errors (reduced from 1%/50%)
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: APP_ENV === "production" ? 0.03 : 0,

      // Drop low-value span categories to reduce span volume ~50-60%
      ignoreSpans: [
        { op: /^resource\./ }, // CSS/JS/image/font loads — covered by Web Vitals
        { op: "browser.paint" }, // FP/FCP — covered by Web Vitals
        { op: "ui.long-task" }, // High volume, rarely actionable
        { name: /fonts\.googleapis/ }, // Third-party, not debuggable
        { name: /fonts\.gstatic/ },
        { name: /js\.stripe\.com/ },
      ],

      // Only propagate trace headers to our Edge Functions and same-origin
      tracePropagationTargets: [
        /^\//, // Same-origin requests
        // Add your Supabase Edge Function URL pattern here:
        // /^https:\/\/YOUR_PROJECT_REF\.supabase\.co\/functions/,
      ],

      // Release tracking
      release: `{{APP_SLUG}}@${import.meta.env.VITE_APP_VERSION || "0.1.0"}`,

      // Integrations
      integrations: [
        Sentry.browserTracingIntegration(),
        Sentry.replayIntegration({
          maskAllText: true,
          blockAllMedia: true,
        }),
      ],

      // Filter out non-critical errors and apply rate limiting
      beforeSend(event, hint) {
        // Don't send errors in development unless explicitly configured
        if (APP_ENV === "development" && !import.meta.env.VITE_SENTRY_DEBUG) {
          return null;
        }

        // Don't send errors from localhost — dev/test artifacts regardless of env
        if (
          typeof window !== "undefined" &&
          (window.location.hostname === "localhost" ||
            window.location.hostname === "127.0.0.1")
        ) {
          return null;
        }

        // Filter out known non-critical errors
        const error = hint.originalException as Error;

        // AbortError: user navigated away mid-request — not a real bug
        if (
          error?.name === "AbortError" ||
          error?.message?.includes("The operation was aborted")
        ) {
          return null;
        }

        // Fallback: check serialized exception for AbortError/DOMException
        if (
          event.exception?.values?.some(
            (e) =>
              e.type === "AbortError" ||
              (e.type === "DOMException" &&
                (e.value?.includes("aborted") ||
                  e.value?.includes("The operation was aborted"))),
          )
        ) {
          return null;
        }

        // Network errors: user offline or DNS failure — transient, not a bug
        if (error && isNetworkError(error)) {
          return null;
        }

        if (error?.message) {
          // Filter ResizeObserver errors (common but non-critical)
          if (error.message.includes("ResizeObserver")) {
            return null;
          }
          // Filter chunk/dynamic-import errors (handled by lazyWithRetry)
          if (isChunkLoadError(error.message)) {
            return null;
          }
          // Filter ServiceWorker install errors (dev/PWA artifact)
          if (error.message.includes("ServiceWorker script at")) {
            return null;
          }
          // Filter generic Edge Function errors — real message is extracted in service layer
          if (
            error.message.includes(
              "Edge Function returned a non-2xx status code",
            )
          ) {
            return null;
          }
          // Filter expected auth errors — wrong password/email is not a bug
          if (error.message.includes("Invalid login credentials")) {
            return null;
          }
        }

        // Filter PostgREST errors thrown as plain objects (not Error instances)
        const eventValue = event.exception?.values?.[0]?.value || "";
        if (eventValue.includes("Object captured as exception with keys")) {
          return null;
        }

        // Rate limit: same error at most once per 5 minutes
        if (isRateLimited(event)) {
          return null;
        }

        // Scrub PHI from error data before sending to Sentry
        if (event.exception?.values) {
          for (const ex of event.exception.values) {
            if (ex.value) ex.value = scrubPhiFromString(ex.value);
          }
        }
        if (event.message) {
          event.message = scrubPhiFromString(event.message);
        }
        if (event.breadcrumbs) {
          for (const bc of event.breadcrumbs) {
            if (bc.message) bc.message = scrubPhiFromString(bc.message);
          }
        }

        return event;
      },

      // Drop health check transactions (zero-value noise)
      beforeSendTransaction(event) {
        const name = event.transaction || "";
        if (
          name === "/health" ||
          name === "/ping" ||
          name === "/_healthcheck"
        ) {
          return null;
        }
        return event;
      },

      // Add extra context
      initialScope: {
        tags: {
          app: "{{APP_SLUG}}",
        },
      },
    });
  } catch {
    // Sentry failed to load — app continues without error tracking
  }
}

/**
 * Set user context in Sentry.
 * No-ops gracefully if Sentry hasn't loaded yet.
 */
export function setSentryUser(
  user: {
    id: string;
    email?: string;
    role?: string;
  } | null,
) {
  if (!_sentry) return;

  if (user) {
    _sentry.setUser({
      id: user.id,
      role: user.role,
    });
  } else {
    _sentry.setUser(null);
  }
}

/**
 * Capture an exception in Sentry.
 * No-ops gracefully if Sentry hasn't loaded yet.
 */
export function captureException(
  error: unknown,
  context?: Record<string, unknown>,
) {
  if (!_sentry) return;

  _sentry.captureException(error, context ? { extra: context } : undefined);
}

/**
 * Capture a message in Sentry.
 * No-ops gracefully if Sentry hasn't loaded yet.
 */
export function captureMessage(
  message: string,
  level: "info" | "warning" | "error" = "info",
) {
  if (!_sentry) return;

  _sentry.captureMessage(message, level);
}

/**
 * Report Core Web Vitals to Sentry.
 * All metrics are recorded as breadcrumbs (free, visible in error context).
 * Only "poor" rated metrics are sent as Sentry events to conserve quota.
 *
 * Metrics: CLS (layout shift), LCP (largest paint), INP (interaction delay),
 *          FCP (first paint), TTFB (server response time)
 */
export function initWebVitals() {
  if (!SENTRY_DSN || APP_ENV !== "production") return;

  import("web-vitals")
    .then(({ onCLS, onLCP, onINP, onFCP, onTTFB }) => {
      const report = (metric: {
        name: string;
        value: number;
        rating: "good" | "needs-improvement" | "poor";
      }) => {
        // Breadcrumb for every metric (free — enriches error reports)
        _sentry?.addBreadcrumb({
          category: "web-vital",
          message: `${metric.name}: ${metric.value.toFixed(2)} (${metric.rating})`,
          level: metric.rating === "poor" ? "warning" : "info",
          data: {
            name: metric.name,
            value: metric.value,
            rating: metric.rating,
          },
        });

        // Only send event for poor metrics (conserve quota)
        if (metric.rating === "poor") {
          _sentry?.captureMessage(`Poor Web Vital: ${metric.name}`, {
            level: "warning",
            tags: { "web-vital": metric.name, rating: metric.rating },
            extra: { value: metric.value, rating: metric.rating },
          });
        }
      };

      onCLS(report);
      onLCP(report);
      onINP(report);
      onFCP(report);
      onTTFB(report);
    })
    .catch(() => {
      // web-vitals failed to load — not critical
    });
}

/**
 * Add breadcrumb for debugging.
 * No-ops gracefully if Sentry hasn't loaded yet.
 */
export function addBreadcrumb(
  category: string,
  message: string,
  data?: Record<string, unknown>,
  level: "info" | "warning" | "error" = "info",
) {
  if (!_sentry) return;

  _sentry.addBreadcrumb({
    category,
    message,
    data,
    level,
  });
}
