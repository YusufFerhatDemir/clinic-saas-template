import { emailShell, ctaButton, errorBox, type EmailContent } from "./shell.ts";

export function getAppointmentCancelledTemplate(
  name: string,
  date: string,
  time: string,
  doctorName: string,
  cancelledBy: string,
): EmailContent {
  const cancellerText = cancelledBy === "patient" ? "you" : "the doctor";
  return {
    subject: "Appointment Cancelled - {{CLINIC_NAME}}",
    html: emailShell(
      "Appointment Cancelled",
      `<h2 style="color: #2D4A2D; margin: 0 0 20px;">Hello ${name},</h2>
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 20px;">
        Your appointment has been cancelled by ${cancellerText}. The original appointment details were:
      </p>
      ${errorBox(`
        <p style="margin: 0 0 10px; color: #2D4A2D;"><strong>Date:</strong> ${date}</p>
        <p style="margin: 0 0 10px; color: #2D4A2D;"><strong>Time:</strong> ${time}</p>
        <p style="margin: 0; color: #2D4A2D;"><strong>Doctor:</strong> ${doctorName}</p>
      `)}
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 30px;">
        If you would like to book a new appointment, please visit the portal.
      </p>
      ${ctaButton("{{APP_URL}}/dashboard/appointments", "Book New Appointment")}`,
    ),
  };
}
