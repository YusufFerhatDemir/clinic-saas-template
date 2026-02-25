import {
  emailShell,
  ctaButton,
  successIcon,
  type EmailContent,
} from "./shell.ts";

export function getApprovalEmailTemplate(name: string): EmailContent {
  return {
    subject: "Your Account Has Been Approved",
    html: emailShell(
      "Patient Portal",
      `${successIcon}
      <h2 style="color: #2D4A2D; margin: 0 0 20px; text-align: center;">Great news, ${name}!</h2>
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 20px;">
        Your account at {{CLINIC_NAME}} has been approved. You can now log in and access all features.
      </p>
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 30px;">
        We're excited to have you on board and look forward to supporting your health journey.
      </p>
      ${ctaButton("{{APP_URL}}/login", "Login Now")}`,
    ),
  };
}
