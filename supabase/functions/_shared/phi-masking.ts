/**
 * PII/PHI (Protected Health Information) Masking Utilities for Edge Functions
 *
 * Provides HIPAA-compliant masking functions for patient data
 * used in notifications, video call labels, and error logs.
 */

/**
 * Mask a name: "Jo*** D***" (first 2 chars + ***)
 * Accepts a single full name string or separate first/last.
 */
export function maskName(name: string | null | undefined): string {
  if (!name) return "";
  const parts = name.trim().split(/\s+/);
  return parts.map(maskSingleName).filter(Boolean).join(" ");
}

function maskSingleName(name: string | null | undefined): string {
  if (!name) return "";
  if (name.length <= 2) return name + "***";
  return name.substring(0, 2) + "***";
}

/**
 * Mask an email address: "us***@ex***.com"
 */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return "";
  const atIndex = email.indexOf("@");
  if (atIndex < 1) return "***";
  const local = email.substring(0, atIndex);
  const domain = email.substring(atIndex + 1);
  const visibleLocal = local.substring(0, Math.min(2, local.length));
  const dotIndex = domain.lastIndexOf(".");
  if (dotIndex < 1) return `${visibleLocal}***@***`;
  const domainName = domain.substring(0, dotIndex);
  const tld = domain.substring(dotIndex);
  const visibleDomain = domainName.substring(0, Math.min(2, domainName.length));
  return `${visibleLocal}***@${visibleDomain}***${tld}`;
}

/**
 * Mask a phone number: "+1***4567" (country code prefix + last 4 digits)
 */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "***";
  const last4 = digits.slice(-4);
  // Preserve country code prefix if present
  if (phone.startsWith("+") && digits.length > 4) {
    const countryCode = phone.match(/^\+\d{1,3}/)?.[0] || "+";
    return `${countryCode}***${last4}`;
  }
  return `***${last4}`;
}

/**
 * Mask a medical ID / license number: "LIC-***45" (prefix + last 2 chars)
 */
export function maskMedicalId(id: string | null | undefined): string {
  if (!id) return "";
  if (id.length <= 2) return "***" + id;
  const last2 = id.slice(-2);
  const prefix = id.includes("-") ? id.split("-")[0] + "-" : "";
  return `${prefix}***${last2}`;
}
