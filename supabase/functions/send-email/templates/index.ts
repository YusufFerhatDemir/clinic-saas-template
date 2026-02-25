// Barrel export for all email templates

export { getWelcomeEmailTemplate } from "./welcome.ts";
export { getApprovalEmailTemplate } from "./approval.ts";
export { getRejectionEmailTemplate } from "./rejection.ts";
export { getAppointmentReminderTemplate } from "./appointment-reminder.ts";
export { getAppointmentConfirmationTemplate } from "./appointment-confirmation.ts";
export { getAppointmentCancelledTemplate } from "./appointment-cancelled.ts";
export { getAppointmentRescheduledTemplate } from "./appointment-rescheduled.ts";
export { getPaymentConfirmationTemplate } from "./payment-confirmation.ts";
export { getCustomEmailTemplate } from "./custom.ts";
export { getAdminVerificationTemplate } from "./admin-verification.ts";
export { getAdminApprovalNeededTemplate } from "./admin-approval-needed.ts";
export { getAdminContactChangeTemplate } from "./admin-contact-change.ts";

export type { EmailContent } from "./shell.ts";
