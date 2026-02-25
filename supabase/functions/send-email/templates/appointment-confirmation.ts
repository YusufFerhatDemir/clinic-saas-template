import {
  emailShell,
  ctaButton,
  successIcon,
  infoBox,
  type EmailContent,
} from "./shell.ts";

export function getAppointmentConfirmationTemplate(
  name: string,
  date: string,
  time: string,
  doctorName: string,
): EmailContent {
  return {
    subject: "Appointment Confirmed - {{CLINIC_NAME}}",
    html: emailShell(
      "Appointment Confirmed",
      `${successIcon}
      <h2 style="color: #2D4A2D; margin: 0 0 20px; text-align: center;">Your appointment has been confirmed!</h2>
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 20px;">
        Hello ${name}, your appointment has been confirmed by the doctor. Please see the details below:
      </p>
      ${infoBox(`
        <p style="margin: 0 0 10px; color: #2D4A2D;"><strong>Date:</strong> ${date}</p>
        <p style="margin: 0 0 10px; color: #2D4A2D;"><strong>Time:</strong> ${time}</p>
        <p style="margin: 0; color: #2D4A2D;"><strong>Doctor:</strong> ${doctorName}</p>
      `)}
      <p style="color: #5A6B5A; line-height: 1.6; margin: 0 0 30px;">
        Please arrive on time. You can manage your appointments through the portal.
      </p>
      ${ctaButton("{{APP_URL}}/dashboard/appointments", "View Appointments")}`,
    ),
  };
}
