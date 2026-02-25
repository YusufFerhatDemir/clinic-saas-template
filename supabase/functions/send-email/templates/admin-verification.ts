import { emailShell, ctaButton, codeBox, type EmailContent } from "./shell.ts";

export function getAdminVerificationTemplate(
  name: string,
  code: string,
  verifyLink: string,
): EmailContent {
  return {
    subject: "Admin Verification Code - {{CLINIC_NAME}}",
    html: emailShell(
      "Admin Verification",
      `<h2 style="color: #2D4A2D; margin: 0 0 20px;">Hello ${name},</h2>
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 20px;">
        A new admin account is being created for your email address. Please use the verification code below to confirm your identity:
      </p>
      ${codeBox(code)}
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 24px;">
        Alternatively, you can verify by clicking the button below:
      </p>
      ${ctaButton(verifyLink, "Verify My Email")}
      <p style="color: #8FA68F; font-size: 12px; line-height: 1.5; margin: 24px 0 0;">
        If you did not request this, please ignore this email. The code will expire automatically.
      </p>`,
    ),
  };
}
