/**
 * HMAC Signature Verification Utility
 * Used for validating webhook signatures from Sentry, GitHub, Resend, Twilio, and Daily
 */

/**
 * Timing-safe comparison of two strings
 * Prevents timing attacks by always comparing full length
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

/**
 * Verify Sentry webhook signature
 * Sentry uses HMAC-SHA256 with the client secret
 *
 * @param payload - Raw request body as string
 * @param signature - Value from "Sentry-Hook-Signature" header
 * @param secret - Sentry client secret (SENTRY_WEBHOOK_SECRET)
 * @returns true if signature is valid
 */
export async function verifySentrySignature(
  payload: string,
  signature: string | null,
  secret: string,
): Promise<boolean> {
  if (!signature || !secret) {
    console.error("Missing Sentry signature or secret");
    return false;
  }

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );

    const signatureBuffer = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(payload),
    );

    const expectedSignature = Array.from(new Uint8Array(signatureBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    return timingSafeEqual(
      expectedSignature.toLowerCase(),
      signature.toLowerCase(),
    );
  } catch (error) {
    console.error("Sentry signature verification failed:", error);
    return false;
  }
}

/**
 * Verify GitHub webhook signature
 * GitHub uses HMAC-SHA256 prefixed with "sha256="
 *
 * @param payload - Raw request body as string
 * @param signature - Value from "X-Hub-Signature-256" header (format: "sha256=...")
 * @param secret - GitHub webhook secret (GITHUB_WEBHOOK_SECRET)
 * @returns true if signature is valid
 */
export async function verifyGitHubSignature(
  payload: string,
  signature: string | null,
  secret: string,
): Promise<boolean> {
  if (!signature || !secret) {
    console.error("Missing GitHub signature or secret");
    return false;
  }

  if (!signature.startsWith("sha256=")) {
    console.error("Invalid GitHub signature format (missing sha256= prefix)");
    return false;
  }

  const providedHash = signature.slice(7);

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );

    const signatureBuffer = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(payload),
    );

    const expectedHash = Array.from(new Uint8Array(signatureBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    return timingSafeEqual(
      expectedHash.toLowerCase(),
      providedHash.toLowerCase(),
    );
  } catch (error) {
    console.error("GitHub signature verification failed:", error);
    return false;
  }
}

/**
 * Verify Resend webhook signature (Svix-based)
 * Resend uses Svix which signs: `${msgId}.${timestamp}.${body}` with HMAC-SHA256
 *
 * @param payload - Raw request body as string
 * @param headers - Request headers object with svix-id, svix-timestamp, svix-signature
 * @param secret - Resend webhook signing secret (whsec_...)
 * @returns true if signature is valid
 */
export async function verifyResendSignature(
  payload: string,
  headers: {
    svixId: string | null;
    svixTimestamp: string | null;
    svixSignature: string | null;
  },
  secret: string,
): Promise<boolean> {
  const { svixId, svixTimestamp, svixSignature } = headers;

  if (!svixId || !svixTimestamp || !svixSignature || !secret) {
    console.error("Missing Resend/Svix signature headers or secret");
    return false;
  }

  try {
    const secretBytes = secret.startsWith("whsec_")
      ? Uint8Array.from(atob(secret.slice(6)), (c) => c.charCodeAt(0))
      : new TextEncoder().encode(secret);

    const key = await crypto.subtle.importKey(
      "raw",
      secretBytes,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );

    const signedContent = `${svixId}.${svixTimestamp}.${payload}`;
    const signatureBuffer = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(signedContent),
    );

    const expectedSignature = btoa(
      String.fromCharCode(...new Uint8Array(signatureBuffer)),
    );

    const signatures = svixSignature.split(" ");
    for (const sig of signatures) {
      const [version, value] = sig.split(",");
      if (version === "v1" && timingSafeEqual(expectedSignature, value)) {
        return true;
      }
    }

    return false;
  } catch (error) {
    console.error("Resend signature verification failed:", error);
    return false;
  }
}

/**
 * Verify Twilio webhook signature
 * Twilio uses HMAC-SHA1 over URL + sorted form params
 *
 * @param params - Parsed form parameters as key-value record
 * @param signature - Value from "X-Twilio-Signature" header
 * @param url - The full webhook URL that Twilio called
 * @param authToken - Twilio Auth Token
 * @returns true if signature is valid
 */
export async function verifyTwilioSignature(
  params: Record<string, string>,
  signature: string | null,
  url: string,
  authToken: string,
): Promise<boolean> {
  if (!signature || !authToken) {
    console.error("Missing Twilio signature or auth token");
    return false;
  }

  try {
    const sortedKeys = Object.keys(params).sort();
    let dataToSign = url;
    for (const key of sortedKeys) {
      dataToSign += key + params[key];
    }

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(authToken),
      { name: "HMAC", hash: "SHA-1" },
      false,
      ["sign"],
    );

    const signatureBuffer = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(dataToSign),
    );

    const expectedSignature = btoa(
      String.fromCharCode(...new Uint8Array(signatureBuffer)),
    );

    return timingSafeEqual(expectedSignature, signature);
  } catch (error) {
    console.error("Twilio signature verification failed:", error);
    return false;
  }
}

/**
 * Verify Supabase Auth Hook signature (Standard Webhooks format)
 * Supabase Auth uses Standard Webhooks with webhook-id, webhook-timestamp, webhook-signature headers
 * The signed content is: `${webhookId}.${webhookTimestamp}.${body}`
 *
 * @param payload - Raw request body as string
 * @param headers - Request headers object with webhook-id, webhook-timestamp, webhook-signature
 * @param secret - Raw base64 secret (the part after "whsec_" in the v1,whsec_<base64> format)
 * @returns true if signature is valid
 */
export async function verifySupabaseAuthHookSignature(
  payload: string,
  headers: {
    webhookId: string | null;
    webhookTimestamp: string | null;
    webhookSignature: string | null;
  },
  secret: string,
): Promise<boolean> {
  const { webhookId, webhookTimestamp, webhookSignature } = headers;

  if (!webhookId || !webhookTimestamp || !webhookSignature || !secret) {
    console.error("Missing Standard Webhooks headers or secret");
    return false;
  }

  // Reject if timestamp is too old (5 minutes tolerance)
  const now = Math.floor(Date.now() / 1000);
  const ts = parseInt(webhookTimestamp, 10);
  if (isNaN(ts) || Math.abs(now - ts) > 300) {
    console.error("Webhook timestamp too old or invalid:", webhookTimestamp);
    return false;
  }

  try {
    const secretStr = secret.startsWith("whsec_") ? secret.slice(6) : secret;
    const secretBytes = Uint8Array.from(atob(secretStr), (c) =>
      c.charCodeAt(0),
    );

    const key = await crypto.subtle.importKey(
      "raw",
      secretBytes,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );

    const signedContent = `${webhookId}.${webhookTimestamp}.${payload}`;
    const signatureBuffer = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(signedContent),
    );

    const expectedSignature = btoa(
      String.fromCharCode(...new Uint8Array(signatureBuffer)),
    );

    const signatures = webhookSignature.split(" ");
    for (const sig of signatures) {
      const [version, value] = sig.split(",");
      if (
        version === "v1" &&
        value &&
        timingSafeEqual(expectedSignature, value)
      ) {
        return true;
      }
    }

    return false;
  } catch (error) {
    console.error("Supabase Auth Hook signature verification failed:", error);
    return false;
  }
}

/**
 * Verify Daily.co webhook signature
 * Daily uses HMAC-SHA256 of the raw payload body, compared as hex
 *
 * @param payload - Raw request body as string
 * @param signature - Value from "X-Webhook-Signature" header (hex string)
 * @param secret - Daily webhook secret
 * @returns true if signature is valid
 */
export async function verifyDailySignature(
  payload: string,
  signature: string | null,
  secret: string,
): Promise<boolean> {
  if (!signature || !secret) {
    console.error("Missing Daily signature or secret");
    return false;
  }

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );

    const signatureBuffer = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(payload),
    );

    const expectedSignature = Array.from(new Uint8Array(signatureBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    return timingSafeEqual(
      expectedSignature.toLowerCase(),
      signature.toLowerCase(),
    );
  } catch (error) {
    console.error("Daily signature verification failed:", error);
    return false;
  }
}
