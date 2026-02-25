import {
  emailShell,
  ctaButton,
  successIcon,
  infoBox,
  type EmailContent,
} from "./shell.ts";

export function getPaymentConfirmationTemplate(
  name: string,
  amount: number,
  currency: string,
  description: string,
): EmailContent {
  const formattedAmount = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
  }).format(amount);

  return {
    subject: "Payment Confirmation - {{CLINIC_NAME}}",
    html: emailShell(
      "Payment Confirmation",
      `${successIcon}
      <h2 style="color: #2D4A2D; margin: 0 0 20px; text-align: center;">Payment Successful!</h2>
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 20px;">
        Hello ${name}, your payment has been processed successfully.
      </p>
      ${infoBox(`
        <p style="margin: 0 0 10px; color: #2D4A2D;"><strong>Amount:</strong> ${formattedAmount}</p>
        <p style="margin: 0; color: #2D4A2D;"><strong>Description:</strong> ${description || "Medical services"}</p>
      `)}
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 30px;">
        A receipt has been added to your account. You can view your payment history in the portal.
      </p>
      ${ctaButton("{{APP_URL}}/dashboard/payments", "View Payment History")}`,
    ),
  };
}
