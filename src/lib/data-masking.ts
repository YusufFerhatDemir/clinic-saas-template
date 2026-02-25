/**
 * Client-side data masking utilities for PHI protection.
 * Masks sensitive data before displaying in non-privileged views.
 */

/**
 * Masks an email address: "john.doe@example.com" → "j***e@e***.com"
 */
export function maskEmail(email: string): string {
  if (!email || !email.includes("@")) return "***@***.***";

  const [local, domain] = email.split("@");
  const [domainName, ...tld] = domain.split(".");

  const maskedLocal =
    local.length <= 2
      ? local[0] + "***"
      : local[0] + "***" + local[local.length - 1];

  const maskedDomain =
    domainName.length <= 2
      ? domainName[0] + "***"
      : domainName[0] + "***";

  return `${maskedLocal}@${maskedDomain}.${tld.join(".")}`;
}

/**
 * Masks a phone number: "+905551234567" → "+90***4567"
 */
export function maskPhone(phone: string): string {
  if (!phone || phone.length < 6) return "***";

  const last4 = phone.slice(-4);
  const prefix = phone.slice(0, phone.length > 10 ? 3 : 2);

  return `${prefix}***${last4}`;
}

/**
 * Masks a name: "John Doe" → "J*** D***"
 */
export function maskName(name: string): string {
  if (!name) return "***";

  return name
    .split(" ")
    .map((part) => (part.length > 0 ? part[0] + "***" : ""))
    .join(" ");
}

/**
 * Masks a medical ID: "MED-12345678" → "MED-****5678"
 */
export function maskMedicalId(id: string): string {
  if (!id || id.length < 4) return "****";

  const prefix = id.includes("-") ? id.split("-")[0] + "-" : "";
  const numPart = id.includes("-") ? id.split("-")[1] : id;
  const last4 = numPart.slice(-4);

  return `${prefix}****${last4}`;
}
