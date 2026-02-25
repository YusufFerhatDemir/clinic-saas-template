import {
  emailShell,
  ctaButton,
  warningBox,
  type EmailContent,
} from "./shell.ts";

export function getAdminApprovalNeededTemplate(
  name: string,
  newAdminName: string,
  newAdminEmail: string,
): EmailContent {
  return {
    subject: "New Admin Pending Approval - {{CLINIC_NAME}}",
    html: emailShell(
      "Admin Approval Required",
      `<h2 style="color: #2D4A2D; margin: 0 0 20px;">Hello ${name},</h2>
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 20px;">
        A new administrator account has been created and requires your approval:
      </p>
      ${warningBox(`
        <p style="margin: 0 0 8px; color: #2D4A2D;"><strong>Name:</strong> ${newAdminName}</p>
        <p style="margin: 0; color: #2D4A2D;"><strong>Email:</strong> ${newAdminEmail}</p>
      `)}
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 24px;">
        Both email and phone have been verified. Please review and approve or reject this request in the admin panel.
      </p>
      ${ctaButton("{{APP_URL}}/admin/admin-approvals", "Review in Admin Panel")}`,
    ),
  };
}
