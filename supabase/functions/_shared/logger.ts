/**
 * Structured JSON logger for Supabase Edge Functions.
 * Outputs machine-parseable JSON lines for log aggregators.
 *
 * Production (DENO_DEPLOYMENT_ID set): warn+ only
 * Development: debug+
 *
 * Usage:
 *   import { createLogger } from "../_shared/logger.ts";
 *   const log = createLogger("my-function");
 *   log.info("Processing request", { userId, action });
 */

type LogLevel = "debug" | "info" | "warn" | "error";

const LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

// DENO_DEPLOYMENT_ID is set in Supabase Edge Function production runtime
const IS_PRODUCTION = !!Deno.env.get("DENO_DEPLOYMENT_ID");
const MIN_LEVEL: LogLevel = IS_PRODUCTION ? "warn" : "debug";

export interface Logger {
  debug(msg: string, data?: Record<string, unknown>): void;
  info(msg: string, data?: Record<string, unknown>): void;
  warn(msg: string, data?: Record<string, unknown>): void;
  error(msg: string, data?: Record<string, unknown>): void;
}

/**
 * Create a structured logger scoped to an Edge Function.
 *
 * @param functionName - Edge Function name (e.g., "stripe-webhook")
 * @param requestId - Optional correlation ID; auto-generated if omitted
 */
export function createLogger(functionName: string, requestId?: string): Logger {
  const rid = requestId ?? crypto.randomUUID().slice(0, 8);

  function emit(
    level: LogLevel,
    msg: string,
    data?: Record<string, unknown>,
  ): void {
    if (LEVELS[level] < LEVELS[MIN_LEVEL]) return;

    const entry: Record<string, unknown> = {
      level,
      fn: functionName,
      rid,
      msg,
      ts: new Date().toISOString(),
    };
    if (data) entry.data = data;

    const line = JSON.stringify(entry);

    switch (level) {
      case "error":
        console.error(line);
        break;
      case "warn":
        console.warn(line);
        break;
      default:
        console.log(line);
    }
  }

  return {
    debug: (msg, data) => emit("debug", msg, data),
    info: (msg, data) => emit("info", msg, data),
    warn: (msg, data) => emit("warn", msg, data),
    error: (msg, data) => emit("error", msg, data),
  };
}
