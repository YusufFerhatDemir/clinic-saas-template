// Rate Limiting Utility for Edge Functions
// Provides persistent (Redis) rate limiting with in-memory fallback

import { Redis } from "npm:@upstash/redis@1.34.3";

// =============================================================================
// Types
// =============================================================================

export interface RateLimitConfig {
  /** Maximum number of requests allowed within the window */
  maxRequests: number;
  /** Time window in milliseconds */
  windowMs: number;
  /** Custom identifier (default: IP address from request) */
  identifier?: string;
  /** Skip rate limiting for certain conditions */
  skip?: boolean;
}

export interface RateLimitResult {
  /** Whether the request is allowed */
  allowed: boolean;
  /** Number of remaining requests in the current window */
  remaining: number;
  /** Timestamp when the window resets (Unix milliseconds) */
  resetAt: number;
  /** Total limit for the window */
  limit: number;
  /** Time until reset in seconds */
  retryAfter?: number;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

// =============================================================================
// Redis Store (Persistent — survives cold starts)
// =============================================================================

let redis: Redis | null = null;

try {
  const url = Deno.env.get("UPSTASH_REDIS_REST_URL");
  const token = Deno.env.get("UPSTASH_REDIS_REST_TOKEN");
  if (url && token) {
    redis = new Redis({ url, token });
  }
} catch {
  // Redis not available — will use in-memory fallback
}

// =============================================================================
// In-Memory Store (Fallback)
// =============================================================================

const rateLimitStore = new Map<string, RateLimitEntry>();

const CLEANUP_INTERVAL_MS = 60 * 1000;
let lastCleanup = Date.now();

function cleanupExpiredEntries(): void {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;
  for (const [key, entry] of rateLimitStore.entries()) {
    if (entry.resetAt <= now) {
      rateLimitStore.delete(key);
    }
  }
}

// =============================================================================
// Default Configurations
// =============================================================================

/** Standard rate limit presets */
export const RATE_LIMITS = {
  /** Standard API endpoint: 100 requests per minute */
  standard: {
    maxRequests: 100,
    windowMs: 60 * 1000,
  },
  /** Strict limit for sensitive operations: 10 requests per minute */
  strict: {
    maxRequests: 10,
    windowMs: 60 * 1000,
  },
  /** Expensive operation: 5 requests per hour */
  expensive_operation: {
    maxRequests: 5,
    windowMs: 60 * 60 * 1000,
  },
  /** File upload: 10 uploads per hour */
  fileUpload: {
    maxRequests: 10,
    windowMs: 60 * 60 * 1000,
  },
  /** Token refresh: 6 requests per minute */
  tokenRefresh: {
    maxRequests: 6,
    windowMs: 60 * 1000,
  },
  /** Dashboard queries: 30 requests per minute */
  dashboard: {
    maxRequests: 30,
    windowMs: 60 * 1000,
  },
} as const;

// =============================================================================
// Rate Limiter Functions
// =============================================================================

/**
 * Get client identifier from request
 * Uses X-Forwarded-For or X-Real-IP headers, falls back to "unknown"
 */
export function getClientIdentifier(req: Request): string {
  const forwardedFor = req.headers.get("X-Forwarded-For");
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }

  const realIp = req.headers.get("X-Real-IP");
  if (realIp) {
    return realIp.trim();
  }

  const cfIp = req.headers.get("CF-Connecting-IP");
  if (cfIp) {
    return cfIp.trim();
  }

  return "unknown";
}

/**
 * Check rate limit for a given identifier
 * Tries Redis first (persistent), falls back to in-memory store
 */
export async function checkRateLimit(
  identifier: string,
  config: Omit<RateLimitConfig, "identifier">,
): Promise<RateLimitResult> {
  const { maxRequests, windowMs } = config;

  if (redis) {
    try {
      return await checkRateLimitRedis(identifier, maxRequests, windowMs);
    } catch {
      // Redis failed — fall through to in-memory
    }
  }

  return checkRateLimitMemory(identifier, maxRequests, windowMs);
}

/**
 * Redis-backed rate limit check (persistent across cold starts)
 * Uses atomic INCR + conditional EXPIRE for race-free counting
 */
async function checkRateLimitRedis(
  identifier: string,
  maxRequests: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const key = `rl:${identifier}`;
  const windowSec = Math.ceil(windowMs / 1000);

  const count = await redis!.incr(key);

  if (count === 1) {
    await redis!.expire(key, windowSec);
  }

  const ttl = await redis!.ttl(key);
  const resetAt = Date.now() + (ttl > 0 ? ttl * 1000 : windowMs);

  const allowed = count <= maxRequests;
  const remaining = Math.max(0, maxRequests - count);
  const retryAfter = allowed
    ? undefined
    : Math.ceil((resetAt - Date.now()) / 1000);

  return { allowed, remaining, resetAt, limit: maxRequests, retryAfter };
}

/**
 * In-memory rate limit check (fallback — resets on cold start)
 */
function checkRateLimitMemory(
  identifier: string,
  maxRequests: number,
  windowMs: number,
): RateLimitResult {
  cleanupExpiredEntries();

  const now = Date.now();
  const key = identifier;

  let entry = rateLimitStore.get(key);

  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowMs };
    rateLimitStore.set(key, entry);
  }

  entry.count++;

  const allowed = entry.count <= maxRequests;
  const remaining = Math.max(0, maxRequests - entry.count);
  const retryAfter = allowed
    ? undefined
    : Math.ceil((entry.resetAt - now) / 1000);

  return {
    allowed,
    remaining,
    resetAt: entry.resetAt,
    limit: maxRequests,
    retryAfter,
  };
}

/**
 * Apply rate limit to a request
 * Combines identifier extraction and rate limit check
 */
export async function applyRateLimit(
  req: Request,
  config: Omit<RateLimitConfig, "identifier"> & { prefix?: string },
): Promise<RateLimitResult> {
  const clientId = getClientIdentifier(req);
  const prefix = config.prefix || "default";
  const identifier = `${prefix}:${clientId}`;

  return await checkRateLimit(identifier, config);
}

/**
 * Apply user-based rate limit (uses user ID instead of IP)
 */
export async function applyUserRateLimit(
  userId: string,
  config: Omit<RateLimitConfig, "identifier">,
  prefix = "user",
): Promise<RateLimitResult> {
  const identifier = `${prefix}:${userId}`;
  return await checkRateLimit(identifier, config);
}

/**
 * Create rate limit headers for response
 */
export function createRateLimitHeaders(
  result: RateLimitResult,
): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.floor(result.resetAt / 1000)),
  };

  if (result.retryAfter !== undefined) {
    headers["Retry-After"] = String(result.retryAfter);
  }

  return headers;
}

/**
 * Create a 429 Too Many Requests response
 */
export function createRateLimitResponse(
  result: RateLimitResult,
  corsHeaders: Record<string, string> = {},
): Response {
  return new Response(
    JSON.stringify({
      error: "Too many requests",
      code: "RATE_LIMIT",
      message: `Rate limit exceeded. Please try again in ${result.retryAfter} seconds.`,
      retry_after: result.retryAfter,
      limit: result.limit,
      reset_at: new Date(result.resetAt).toISOString(),
    }),
    {
      status: 429,
      headers: {
        ...corsHeaders,
        ...createRateLimitHeaders(result),
        "Content-Type": "application/json",
      },
    },
  );
}

/**
 * Middleware-style rate limiter
 * Returns null if allowed, or a Response if rate limited
 *
 * Usage:
 * ```typescript
 * const rateLimitResponse = await rateLimit(req, RATE_LIMITS.standard);
 * if (rateLimitResponse) return rateLimitResponse;
 * // Continue with normal processing
 * ```
 */
export async function rateLimit(
  req: Request,
  config: Omit<RateLimitConfig, "identifier"> & { prefix?: string },
  corsHeaders: Record<string, string> = {},
): Promise<Response | null> {
  const result = await applyRateLimit(req, config);

  if (!result.allowed) {
    return createRateLimitResponse(result, corsHeaders);
  }

  return null;
}

/**
 * User-based rate limiter middleware
 * Returns null if allowed, or a Response if rate limited
 */
export async function userRateLimit(
  userId: string,
  config: Omit<RateLimitConfig, "identifier">,
  corsHeaders: Record<string, string> = {},
  prefix = "user",
): Promise<Response | null> {
  const result = await applyUserRateLimit(userId, config, prefix);

  if (!result.allowed) {
    return createRateLimitResponse(result, corsHeaders);
  }

  return null;
}

// =============================================================================
// Exports
// =============================================================================

export default {
  RATE_LIMITS,
  checkRateLimit,
  applyRateLimit,
  applyUserRateLimit,
  createRateLimitHeaders,
  createRateLimitResponse,
  rateLimit,
  userRateLimit,
  getClientIdentifier,
};
