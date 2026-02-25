import { z } from "zod";
import { emailSchema, phoneSchema, nameSchema } from "./common";

export const patientProfileSchema = z.object({
  first_name: nameSchema,
  last_name: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
  date_of_birth: z.string().optional(),
  gender: z.enum(["male", "female", "other", "prefer_not_to_say"]).optional(),
  address: z.string().max(500).optional(),
  emergency_contact_name: z.string().max(100).optional(),
  emergency_contact_phone: phoneSchema,
});

export const doctorProfileSchema = z.object({
  first_name: nameSchema,
  last_name: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
  specialty: z.string().min(2, "Specialty is required"),
  license_number: z.string().min(2, "License number is required"),
  bio: z.string().max(1000).optional(),
  consultation_fee: z.number().min(0).optional(),
  available_days: z.array(z.number().int().min(0).max(6)).optional(),
});

export const adminProfileSchema = z.object({
  first_name: nameSchema,
  last_name: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
});

export type PatientProfile = z.infer<typeof patientProfileSchema>;
export type DoctorProfile = z.infer<typeof doctorProfileSchema>;
export type AdminProfile = z.infer<typeof adminProfileSchema>;
