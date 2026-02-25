import { emailShell, codeBox, type EmailContent } from "./shell.ts";

export function getAdminContactChangeTemplate(
  name: string,
  code: string,
  channel: string,
): EmailContent {
  const channelLabel = channel === "email" ? "email address" : "phone number";
  return {
    subject: `Verify Your New ${channel === "email" ? "Email" : "Phone"} - {{CLINIC_NAME}}`,
    html: emailShell(
      "Contact Change Verification",
      `<h2 style="color: #2D4A2D; margin: 0 0 20px;">Hello ${name},</h2>
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 20px;">
        You requested to change your ${channelLabel}. Please use the verification code below to confirm:
      </p>
      ${codeBox(code)}
      <p style="color: #8FA68F; font-size: 12px; line-height: 1.5; margin: 0;">
        If you did not request this change, please ignore this email. The code will expire automatically.
      </p>`,
    ),
  };
}
