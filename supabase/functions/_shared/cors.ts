// Dynamic CORS origin validation for Supabase Edge Functions
// Replace {{PRODUCTION_ORIGINS}} with your actual production/staging origins

const PRODUCTION_ORIGINS = [
  // {{PRODUCTION_ORIGINS}} — Add your production and staging origins here
  // e.g., "https://app.example.com", "https://staging.example.com"
];

const DEV_ORIGINS = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:5173",
];

const isDev = Deno.env.get("ENVIRONMENT") === "development";
const ALLOWED_ORIGINS = isDev
  ? [...PRODUCTION_ORIGINS, ...DEV_ORIGINS]
  : PRODUCTION_ORIGINS;

/**
 * Build CORS headers with dynamic origin validation.
 * Only whitelisted origins receive Access-Control-Allow-Origin.
 * Non-browser requests (no Origin header) still work — they just don't get CORS headers.
 */
export function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin");
  const base: Record<string, string> = {
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-application-name, x-supabase-api-version, sentry-trace, baggage",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  };
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    return { ...base, "Access-Control-Allow-Origin": origin, Vary: "Origin" };
  }
  return base;
}
