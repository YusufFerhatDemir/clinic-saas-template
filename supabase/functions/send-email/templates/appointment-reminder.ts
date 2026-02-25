import { emailShell, ctaButton, infoBox, type EmailContent } from "./shell.ts";

export function getAppointmentReminderTemplate(
  name: string,
  date: string,
  time: string,
  doctorName: string,
): EmailContent {
  return {
    subject: "Appointment Reminder - {{CLINIC_NAME}}",
    html: emailShell(
      "Appointment Reminder",
      `<h2 style="color: #2D4A2D; margin: 0 0 20px;">Hello ${name},</h2>
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 20px;">
        This is a reminder of your upcoming appointment:
      </p>
      ${infoBox(`
        <p style="margin: 0 0 10px; color: #2D4A2D;"><strong>Date:</strong> ${date}</p>
        <p style="margin: 0 0 10px; color: #2D4A2D;"><strong>Time:</strong> ${time}</p>
        <p style="margin: 0; color: #2D4A2D;"><strong>Doctor:</strong> ${doctorName}</p>
      `)}
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 30px;">
        Please arrive on time. For questions or changes, please contact us or manage your appointment through the portal.
      </p>
      ${ctaButton("{{APP_URL}}/dashboard/appointments", "View Appointments")}`,
    ),
  };
}
