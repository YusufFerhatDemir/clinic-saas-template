import {
  emailShell,
  ctaButton,
  warningBox,
  type EmailContent,
} from "./shell.ts";

export function getAppointmentRescheduledTemplate(
  name: string,
  oldDate: string,
  oldTime: string,
  newDate: string,
  newTime: string,
  doctorName: string,
): EmailContent {
  return {
    subject: "Appointment Rescheduled - {{CLINIC_NAME}}",
    html: emailShell(
      "Appointment Rescheduled",
      `<h2 style="color: #2D4A2D; margin: 0 0 20px;">Hello ${name},</h2>
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 20px;">
        Your appointment has been rescheduled. Please see the updated details below:
      </p>
      ${warningBox(`
        <p style="margin: 0 0 5px; color: #5A6B5A; font-size: 12px; text-transform: uppercase;">Previous Appointment</p>
        <p style="margin: 0; color: #2D4A2D;"><s>${oldDate} at ${oldTime}</s></p>
      `)}
      <div style="background: #E8F5E9; border-radius: 12px; padding: 20px; margin: 0 0 20px; border-left: 4px solid #81C784;">
        <p style="margin: 0 0 5px; color: #5A6B5A; font-size: 12px; text-transform: uppercase;">New Appointment</p>
        <p style="margin: 0 0 10px; color: #2D4A2D;"><strong>Date:</strong> ${newDate}</p>
        <p style="margin: 0 0 10px; color: #2D4A2D;"><strong>Time:</strong> ${newTime}</p>
        <p style="margin: 0; color: #2D4A2D;"><strong>Doctor:</strong> ${doctorName}</p>
      </div>
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 30px;">
        Please confirm your availability. You can manage your appointments through the portal.
      </p>
      ${ctaButton("{{APP_URL}}/dashboard/appointments", "View Appointments")}`,
    ),
  };
}
