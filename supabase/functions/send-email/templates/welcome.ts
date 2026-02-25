import { emailShell, ctaButton, type EmailContent } from "./shell.ts";

export function getWelcomeEmailTemplate(name: string): EmailContent {
  return {
    subject: "Welcome to {{CLINIC_NAME}}!",
    html: emailShell(
      "Patient Portal",
      `<h2 style="color: #2D4A2D; margin: 0 0 20px;">Welcome, ${name}!</h2>
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 20px;">
        Thank you for registering with {{CLINIC_NAME}}. Your account is ready to use!
      </p>
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 30px;">
        You can now log in and start your health journey with us.
      </p>
      ${ctaButton("{{APP_URL}}/login", "Go to Portal")}`,
    ),
  };
}
