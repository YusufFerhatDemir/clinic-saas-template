import { emailShell, type EmailContent } from "./shell.ts";

export function getRejectionEmailTemplate(
  name: string,
  reason?: string,
): EmailContent {
  const reasonSection = reason
    ? `<div style="background: #FFF5F5; border-left: 4px solid #E53E3E; padding: 15px 20px; margin: 0 0 20px; border-radius: 0 8px 8px 0;">
        <p style="color: #2D4A2D; font-weight: 600; margin: 0 0 5px;">Reason:</p>
        <p style="color: #5A6B5A; margin: 0; line-height: 1.5;">${reason}</p>
      </div>`
    : "";

  return {
    subject: "Your Registration Request - {{CLINIC_NAME}}",
    html: emailShell(
      "Patient Portal",
      `<h2 style="color: #2D4A2D; margin: 0 0 20px;">Hello ${name},</h2>
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 20px;">
        Thank you for your interest in {{CLINIC_NAME}}. Unfortunately, we are unable to approve your registration request at this time.
      </p>
      ${reasonSection}
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 30px;">
        If you have any questions or believe this was a mistake, please contact us at: <a href="mailto:{{SUPPORT_EMAIL}}" style="color: {{BRAND_PRIMARY_COLOR}};">{{SUPPORT_EMAIL}}</a>
      </p>`,
    ),
  };
}
