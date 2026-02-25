/**
 * Timezone-aware date/time formatting utilities.
 * Uses Intl.DateTimeFormat (no heavy date library dependency).
 */

const DEFAULT_LOCALE = "en-US";
const DEFAULT_TIMEZONE = "UTC";

/**
 * Format a date for display: "Feb 24, 2026"
 */
export function formatDate(
  date: string | Date,
  options?: { locale?: string; timezone?: string }
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const locale = options?.locale ?? DEFAULT_LOCALE;
  const timeZone = options?.timezone ?? DEFAULT_TIMEZONE;

  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone,
  }).format(d);
}

/**
 * Format a date with time: "Feb 24, 2026, 2:30 PM"
 */
export function formatDateTime(
  date: string | Date,
  options?: { locale?: string; timezone?: string }
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const locale = options?.locale ?? DEFAULT_LOCALE;
  const timeZone = options?.timezone ?? DEFAULT_TIMEZONE;

  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(d);
}

/**
 * Format relative time: "5 minutes ago", "in 2 hours", "yesterday"
 */
export function formatRelativeTime(
  date: string | Date,
  options?: { locale?: string }
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const now = new Date();
  const diffMs = d.getTime() - now.getTime();
  const diffSec = Math.round(diffMs / 1000);
  const diffMin = Math.round(diffSec / 60);
  const diffHour = Math.round(diffMin / 60);
  const diffDay = Math.round(diffHour / 24);

  const rtf = new Intl.RelativeTimeFormat(options?.locale ?? DEFAULT_LOCALE, {
    numeric: "auto",
  });

  if (Math.abs(diffSec) < 60) return rtf.format(diffSec, "second");
  if (Math.abs(diffMin) < 60) return rtf.format(diffMin, "minute");
  if (Math.abs(diffHour) < 24) return rtf.format(diffHour, "hour");
  if (Math.abs(diffDay) < 30) return rtf.format(diffDay, "day");

  return formatDate(d, options);
}

/**
 * Format an appointment time slot: "Mon, Feb 24 · 2:30 - 3:00 PM"
 */
export function formatAppointmentSlot(
  start: string | Date,
  durationMinutes: number,
  options?: { locale?: string; timezone?: string }
): string {
  const s = typeof start === "string" ? new Date(start) : start;
  const e = new Date(s.getTime() + durationMinutes * 60 * 1000);
  const locale = options?.locale ?? DEFAULT_LOCALE;
  const timeZone = options?.timezone ?? DEFAULT_TIMEZONE;

  const datePart = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone,
  }).format(s);

  const startTime = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(s);

  const endTime = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(e);

  return `${datePart} · ${startTime} - ${endTime}`;
}

/**
 * Get ISO date string (YYYY-MM-DD) for database queries.
 */
export function toISODate(date: Date): string {
  return date.toISOString().split("T")[0];
}
