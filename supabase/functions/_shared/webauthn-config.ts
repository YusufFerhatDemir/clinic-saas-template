// WebAuthn Relying Party configuration
export const WEBAUTHN_CONFIG = {
  rpName: "{{CLINIC_NAME}} Patient Portal",
  rpID: Deno.env.get("WEBAUTHN_RP_ID") || "{{WEBAUTHN_RP_ID}}",
  expectedOrigins: (Deno.env.get("WEBAUTHN_ORIGINS") || "https://{{WEBAUTHN_RP_ID}}")
    .split(",")
    .map((o) => o.trim()),
} as const;

// Token configuration
export const TOKEN_CONFIG = {
  accessTokenExpiry: 60 * 60, // 1 hour (seconds)
  refreshTokenExpiry: 30 * 24 * 60 * 60, // 30 days (seconds)
  refreshGracePeriod: 10 * 60, // 10 min grace before expiry
  maxCredentialsPerUser: 10, // matches DB trigger
} as const;

// Structured logging for passkey events
export function logPasskeyEvent(event: string, data: Record<string, unknown>) {
  console.log(
    JSON.stringify({
      service: "passkey",
      event,
      timestamp: new Date().toISOString(),
      ...data,
    }),
  );
}
