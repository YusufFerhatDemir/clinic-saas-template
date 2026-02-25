// Shared HTML email shell for all email templates

export function emailShell(subtitle: string, content: string): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #F8FAF8; margin: 0; padding: 20px;">
  <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
    <div style="background: linear-gradient(135deg, {{BRAND_PRIMARY_COLOR}} 0%, {{BRAND_PRIMARY_COLOR}}88 100%); padding: 40px 30px; text-align: center;">
      <h1 style="color: white; margin: 0; font-size: 28px;">{{CLINIC_NAME}}</h1>
      <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0;">${subtitle}</p>
    </div>
    <div style="padding: 40px 30px;">
      ${content}
    </div>
    <div style="background: #F8FAF8; padding: 20px 30px; text-align: center; border-top: 1px solid #E8F2E8;">
      <p style="color: #8FA68F; font-size: 12px; margin: 0;">
        &copy; ${new Date().getFullYear()} {{CLINIC_NAME}}. All rights reserved.
      </p>
    </div>
  </div>
</body>
</html>`;
}

export const ctaButton = (href: string, text: string) =>
  `<div style="text-align: center;">
    <a href="${href}" style="display: inline-block; background: linear-gradient(135deg, {{BRAND_PRIMARY_COLOR}} 0%, {{BRAND_PRIMARY_COLOR}}CC 100%); color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600;">
      ${text}
    </a>
  </div>`;

export const successIcon =
  '<div style="text-align: center; margin-bottom: 30px;"><span style="display: inline-block; width: 60px; height: 60px; background: #E8F5E9; border-radius: 50%; line-height: 60px; font-size: 30px;">&#x2705;</span></div>';

export const infoBox = (content: string) =>
  `<div style="background: #F8FAF8; border-radius: 12px; padding: 20px; margin: 0 0 20px;">
    ${content}
  </div>`;

export const warningBox = (content: string) =>
  `<div style="background: #FFF8E1; border-radius: 12px; padding: 20px; margin: 0 0 24px; border-left: 4px solid #FFB74D;">
    ${content}
  </div>`;

export const errorBox = (content: string) =>
  `<div style="background: #FFF5F5; border-radius: 12px; padding: 20px; margin: 0 0 20px; border-left: 4px solid #E57373;">
    ${content}
  </div>`;

export const codeBox = (code: string, expiryText = "Expires in 10 minutes") =>
  `<div style="background: #F8FAF8; border-radius: 12px; padding: 24px; margin: 0 0 24px; text-align: center; border: 2px dashed {{BRAND_PRIMARY_COLOR}};">
    <p style="color: #4A5A4A; font-size: 14px; margin: 0 0 8px;">Your verification code:</p>
    <p style="color: #2D4A2D; font-size: 36px; font-weight: bold; letter-spacing: 8px; margin: 0; font-family: monospace;">${code}</p>
    <p style="color: #8FA68F; font-size: 12px; margin: 8px 0 0;">${expiryText}</p>
  </div>`;

export type EmailContent = { subject: string; html: string };
