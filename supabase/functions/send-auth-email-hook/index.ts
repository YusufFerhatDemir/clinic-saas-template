/**
 * Send Auth Email Hook Edge Function
 *
 * Called by Supabase Auth's Send Email Hook when transactional emails need delivery.
 * Sends emails via Resend API with {{CLINIC_NAME}} branding.
 *
 * Handles ALL Supabase Auth email types:
 * - signup (email confirmation/verification with OTP)
 * - recovery (password reset)
 * - magiclink (passwordless login)
 * - invite (user invitation)
 * - email_change (email address update, supports secure dual-email flow)
 *
 * Required secrets: RESEND_API_KEY, SUPABASE_URL, HOOK_SECRET
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;

interface SendEmailHookPayload {
  user: {
    id: string;
    email: string;
    email_new?: string;
    user_metadata: {
      first_name?: string;
      last_name?: string;
    };
  };
  email_data: {
    token: string;
    token_hash: string;
    redirect_to: string;
    email_action_type:
      | "signup"
      | "recovery"
      | "magiclink"
      | "invite"
      | "email_change";
    site_url: string;
    token_new?: string;
    token_hash_new?: string;
  };
}

interface EmailPayload {
  from: string;
  to: string;
  subject: string;
  html: string;
}

// TODO: Replace with your verified sender domain
const FROM_EMAIL = "{{CLINIC_NAME}} <noreply@{{EMAIL_DOMAIN}}>";

// ============================================================================
// URL Builders
// ============================================================================

function buildVerificationUrl(
  tokenHash: string,
  type: string,
  redirectTo: string,
): string {
  const params = new URLSearchParams({
    token: tokenHash,
    type: type,
    redirect_to: redirectTo,
  });
  return `${SUPABASE_URL}/auth/v1/verify?${params.toString()}`;
}

// ============================================================================
// Email Templates
// ============================================================================

function wrapEmailTemplate(
  title: string,
  subtitle: string,
  content: string,
): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f8f9fa; margin: 0; padding: 20px;">
  <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
    <div style="background: linear-gradient(135deg, {{BRAND_PRIMARY_COLOR}} 0%, {{BRAND_PRIMARY_COLOR}}99 100%); padding: 40px 30px; text-align: center;">
      <h1 style="color: white; margin: 0; font-size: 28px;">{{CLINIC_NAME}}</h1>
      <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0;">${subtitle}</p>
    </div>
    <div style="padding: 40px 30px;">
      ${content}
    </div>
    <div style="background: #f8f9fa; padding: 20px 30px; text-align: center; border-top: 1px solid #e9ecef;">
      <p style="color: #6c757d; font-size: 12px; margin: 0;">
        &copy; ${new Date().getFullYear()} {{CLINIC_NAME}}. All rights reserved.
      </p>
    </div>
  </div>
</body>
</html>
  `;
}

function getConfirmationTemplate(
  name: string,
  otpCode: string,
  confirmUrl: string,
): { subject: string; html: string } {
  const otpDigits = otpCode
    .split("")
    .map(
      (digit) =>
        `<td style="width: 48px; height: 56px; background: #f0f7f0; border: 2px solid {{BRAND_PRIMARY_COLOR}}; border-radius: 8px; text-align: center; font-size: 28px; font-weight: 700; color: #2D4A2D; font-family: 'Courier New', monospace;">${digit}</td>`,
    )
    .join('<td style="width: 8px;"></td>');

  const content = `
    <h2 style="color: #2D4A2D; margin: 0 0 20px; text-align: center;">Your Verification Code</h2>
    <p style="color: #5A6B5A; line-height: 1.6;">Hello ${name},</p>
    <p style="color: #5A6B5A; line-height: 1.6;">Thank you for registering with {{CLINIC_NAME}}! Enter the following code to verify your email address:</p>
    <div style="text-align: center; margin: 24px 0;">
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin: 0 auto;">
        <tr>${otpDigits}</tr>
      </table>
    </div>
    <p style="color: #6c757d; font-size: 13px; text-align: center;">This code will expire in 24 hours.</p>
    <div style="border-top: 1px solid #e9ecef; padding-top: 24px; margin-top: 8px;">
      <p style="color: #5A6B5A; font-size: 14px; text-align: center;">Or verify by clicking the button below:</p>
      <div style="text-align: center; margin: 16px 0;">
        <a href="${confirmUrl}" style="display: inline-block; background: linear-gradient(135deg, {{BRAND_PRIMARY_COLOR}} 0%, {{BRAND_PRIMARY_COLOR}}99 100%); color: white; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: 600; font-size: 14px;">
          Verify Email Address
        </a>
      </div>
    </div>
    <p style="color: #6c757d; font-size: 12px;">If you didn't create an account, you can safely ignore this email.</p>
  `;

  return {
    subject: `Your Verification Code - {{CLINIC_NAME}}`,
    html: wrapEmailTemplate("Verify Email", "Email Verification", content),
  };
}

function getRecoveryTemplate(
  name: string,
  resetUrl: string,
): { subject: string; html: string } {
  const content = `
    <h2 style="color: #2D4A2D; margin: 0 0 20px;">Reset Your Password</h2>
    <p style="color: #5A6B5A; line-height: 1.6;">Hello ${name},</p>
    <p style="color: #5A6B5A; line-height: 1.6;">We received a request to reset your password. Click the button below to create a new one.</p>
    <div style="text-align: center; margin: 30px 0;">
      <a href="${resetUrl}" style="display: inline-block; background: linear-gradient(135deg, {{BRAND_PRIMARY_COLOR}} 0%, {{BRAND_PRIMARY_COLOR}}99 100%); color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600;">
        Reset Password
      </a>
    </div>
    <p style="color: #6c757d; font-size: 12px;">This link will expire in 1 hour. If you didn't request a password reset, you can safely ignore this email.</p>
  `;

  return {
    subject: `Reset Your Password - {{CLINIC_NAME}}`,
    html: wrapEmailTemplate("Reset Password", "Password Recovery", content),
  };
}

function getMagicLinkTemplate(
  name: string,
  magicUrl: string,
): { subject: string; html: string } {
  const content = `
    <h2 style="color: #2D4A2D; margin: 0 0 20px;">Sign In</h2>
    <p style="color: #5A6B5A; line-height: 1.6;">Hello ${name},</p>
    <p style="color: #5A6B5A; line-height: 1.6;">Click the button below to sign in. No password needed!</p>
    <div style="text-align: center; margin: 30px 0;">
      <a href="${magicUrl}" style="display: inline-block; background: linear-gradient(135deg, {{BRAND_PRIMARY_COLOR}} 0%, {{BRAND_PRIMARY_COLOR}}99 100%); color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600;">
        Sign In
      </a>
    </div>
    <p style="color: #6c757d; font-size: 12px;">This link will expire in 10 minutes.</p>
  `;

  return {
    subject: `Sign In - {{CLINIC_NAME}}`,
    html: wrapEmailTemplate("Sign In", "Magic Link", content),
  };
}

function getInviteTemplate(
  name: string,
  inviteUrl: string,
): { subject: string; html: string } {
  const content = `
    <h2 style="color: #2D4A2D; margin: 0 0 20px;">You're Invited</h2>
    <p style="color: #5A6B5A; line-height: 1.6;">Hello ${name},</p>
    <p style="color: #5A6B5A; line-height: 1.6;">You've been invited to join {{CLINIC_NAME}}. Click the button below to accept and set up your account.</p>
    <div style="text-align: center; margin: 30px 0;">
      <a href="${inviteUrl}" style="display: inline-block; background: linear-gradient(135deg, {{BRAND_PRIMARY_COLOR}} 0%, {{BRAND_PRIMARY_COLOR}}99 100%); color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600;">
        Accept Invitation
      </a>
    </div>
    <p style="color: #6c757d; font-size: 12px;">This invitation will expire in 7 days.</p>
  `;

  return {
    subject: `You're Invited - {{CLINIC_NAME}}`,
    html: wrapEmailTemplate("Invitation", "You're Invited", content),
  };
}

function getEmailChangeTemplate(
  name: string,
  confirmUrl: string,
  isNewEmail: boolean,
): { subject: string; html: string } {
  const actionText = isNewEmail
    ? "confirm your new email address"
    : "confirm the email change";

  const content = `
    <h2 style="color: #2D4A2D; margin: 0 0 20px;">Confirm Email Change</h2>
    <p style="color: #5A6B5A; line-height: 1.6;">Hello ${name},</p>
    <p style="color: #5A6B5A; line-height: 1.6;">Click the button below to ${actionText}.</p>
    <div style="text-align: center; margin: 30px 0;">
      <a href="${confirmUrl}" style="display: inline-block; background: linear-gradient(135deg, {{BRAND_PRIMARY_COLOR}} 0%, {{BRAND_PRIMARY_COLOR}}99 100%); color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600;">
        Confirm Email Change
      </a>
    </div>
    <p style="color: #6c757d; font-size: 12px;">This link will expire in 24 hours. If you didn't request this change, please contact support immediately.</p>
  `;

  return {
    subject: `Confirm Email Change - {{CLINIC_NAME}}`,
    html: wrapEmailTemplate("Email Change", "Email Confirmation", content),
  };
}

// ============================================================================
// Email Sending
// ============================================================================

async function sendEmail(
  payload: EmailPayload,
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error("Resend API error:", error);
      return { success: false, error: JSON.stringify(error) };
    }

    const result = await response.json();
    console.log("Email sent via Resend:", result.id);
    return { success: true };
  } catch (error) {
    console.error("Failed to send email:", error);
    return { success: false, error: String(error) };
  }
}

// ============================================================================
// Main Handler
// ============================================================================

serve(async (req) => {
  try {
    // TODO: Verify hook signature using Standard Webhooks (HOOK_SECRET)
    // See: https://supabase.com/docs/guides/auth/auth-hooks#hook-payload-signature
    const hookSecret = Deno.env.get("HOOK_SECRET");
    if (!hookSecret) {
      console.error("HOOK_SECRET not configured");
      return new Response(
        JSON.stringify({
          error: { http_code: 500, message: "Hook secret not configured" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    const rawBody = await req.text();
    // TODO: Add signature verification here (see _shared/hmac.ts)

    const payload: SendEmailHookPayload = JSON.parse(rawBody);
    const { user, email_data } = payload;

    if (
      !user?.email ||
      !email_data?.token_hash ||
      !email_data?.email_action_type
    ) {
      return new Response(
        JSON.stringify({
          error: { http_code: 400, message: "Invalid hook payload" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    const firstName = user.user_metadata?.first_name;
    const lastName = user.user_metadata?.last_name;
    const displayName =
      firstName && lastName
        ? `${firstName} ${lastName}`
        : firstName || user.email.split("@")[0];

    const { email_action_type, token_hash, redirect_to } = email_data;

    const typeMap: Record<string, string> = {
      signup: "signup",
      recovery: "recovery",
      magiclink: "magiclink",
      invite: "invite",
      email_change: "email_change",
    };

    const verifyType = typeMap[email_action_type] || email_action_type;
    const verificationUrl = buildVerificationUrl(
      token_hash,
      verifyType,
      redirect_to,
    );

    let emailContent: { subject: string; html: string };
    let recipientEmail = user.email;

    switch (email_action_type) {
      case "signup":
        emailContent = getConfirmationTemplate(
          displayName,
          email_data.token,
          verificationUrl,
        );
        break;

      case "recovery":
        emailContent = getRecoveryTemplate(displayName, verificationUrl);
        break;

      case "magiclink":
        emailContent = getMagicLinkTemplate(displayName, verificationUrl);
        break;

      case "invite":
        emailContent = getInviteTemplate(displayName, verificationUrl);
        break;

      case "email_change":
        if (email_data.token_hash_new && user.email_new) {
          // Secure Email Change: send to BOTH old and new email
          const oldEmailContent = getEmailChangeTemplate(
            displayName,
            verificationUrl,
            false,
          );
          await sendEmail({
            from: FROM_EMAIL,
            to: user.email,
            subject: oldEmailContent.subject,
            html: oldEmailContent.html,
          });

          const newEmailUrl = buildVerificationUrl(
            email_data.token_hash_new,
            verifyType,
            redirect_to,
          );
          emailContent = getEmailChangeTemplate(displayName, newEmailUrl, true);
          recipientEmail = user.email_new;
        } else {
          emailContent = getEmailChangeTemplate(
            displayName,
            verificationUrl,
            true,
          );
          recipientEmail = user.email_new || user.email;
        }
        break;

      default:
        return new Response(
          JSON.stringify({
            error: {
              http_code: 400,
              message: `Unknown email action type: ${email_action_type}`,
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
    }

    const result = await sendEmail({
      from: FROM_EMAIL,
      to: recipientEmail,
      subject: emailContent.subject,
      html: emailContent.html,
    });

    if (!result.success) {
      return new Response(
        JSON.stringify({
          error: {
            http_code: 500,
            message: result.error || "Failed to send email via Resend",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    // Success: return empty object (Auth Hook contract)
    return new Response(JSON.stringify({}), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Send Auth Email Hook error:", error);
    return new Response(
      JSON.stringify({
        error: {
          http_code: 500,
          message: `Hook error: ${error instanceof Error ? error.message : "Unknown error"}`,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }
});
