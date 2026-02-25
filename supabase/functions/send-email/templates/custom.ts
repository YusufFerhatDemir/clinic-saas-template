import { emailShell, ctaButton, type EmailContent } from "./shell.ts";

export function getCustomEmailTemplate(
  name: string,
  subject: string,
  body: string,
): EmailContent {
  const htmlBody = body.replace(/\n/g, "<br>");

  return {
    subject,
    html: emailShell(
      "Patient Portal",
      `<h2 style="color: #2D4A2D; margin: 0 0 20px;">Hello ${name},</h2>
      <div style="color: #5A6B5A; line-height: 1.6; margin: 0 0 30px;">
        ${htmlBody}
      </div>
      ${ctaButton("{{APP_URL}}/login", "Go to Portal")}`,
    ),
  };
}
