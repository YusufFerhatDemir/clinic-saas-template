import { z } from "zod";

export const emailSchema = z
  .string()
  .email("Invalid email address")
  .min(1, "Email is required");

export const phoneSchema = z
  .string()
  .regex(/^\+\d{8,15}$/, "Invalid phone number format (e.g. +905551234567)")
  .optional()
  .or(z.literal(""));

export const passwordSchema = z
  .string()
  .min(8, "Minimum 8 characters")
  .regex(/[A-Z]/, "At least one uppercase letter")
  .regex(/[a-z]/, "At least one lowercase letter")
  .regex(/\d/, "At least one number");

export const nameSchema = z
  .string()
  .min(2, "Name must be at least 2 characters")
  .max(100, "Name is too long");

export const slugSchema = z
  .string()
  .regex(/^[a-z0-9-]+$/, "Only lowercase letters, numbers, and hyphens")
  .min(2)
  .max(50);

export const dateSchema = z.string().refine(
  (val) => !isNaN(Date.parse(val)),
  { message: "Invalid date format" }
);

export const paginationSchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

export type PaginationParams = z.infer<typeof paginationSchema>;
