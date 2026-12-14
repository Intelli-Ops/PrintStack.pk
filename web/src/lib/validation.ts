import { z } from "zod";

/** Accepts 03001234567, 0300-1234567, +923001234567 or 923001234567. Returns 03001234567. */
export function normalizePkPhone(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, "");
  const m = /^(?:\+?92|0)(3\d{9})$/.exec(digits);
  if (!m) return null;
  return `0${m[1]}`;
}

export function formatPkPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  return phone.length === 11 ? `${phone.slice(0, 4)}-${phone.slice(4)}` : phone;
}

/** Accepts 13 digits with or without dashes. Returns 12345-1234567-1. */
export function normalizeCnic(input: string): string | null {
  const digits = input.replace(/[\s-]/g, "");
  if (!/^\d{13}$/.test(digits)) return null;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Enter your email address.")
  .max(254, "Email is too long.")
  .pipe(z.email("Enter a valid email address."));

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password must be at most 72 characters.")
  .regex(/[A-Za-z]/, "Password must contain at least one letter.")
  .regex(/\d/, "Password must contain at least one number.");

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Enter your full name.")
  .max(100, "Name is too long.");

export const businessNameSchema = z
  .string()
  .trim()
  .max(120, "Business name is too long.")
  .transform((v) => (v === "" ? null : v));

export const phoneSchema = z
  .string()
  .trim()
  .min(1, "Enter a mobile number.")
  .transform((v, ctx) => {
    const n = normalizePkPhone(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: "Enter a Pakistani mobile number like 0300-1234567." });
      return z.NEVER;
    }
    return n;
  });

export const cnicSchema = z
  .string()
  .trim()
  .min(1, "Enter your CNIC number.")
  .transform((v, ctx) => {
    const n = normalizeCnic(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: "Enter a 13-digit CNIC like 35202-1234567-1." });
      return z.NEVER;
    }
    return n;
  });

export const otpSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "Enter the 6-digit code from the email.");

/** Turns a FormData into a plain object for zod. */
export function formToObject(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}

export type FieldErrors = Record<string, string | undefined>;

export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
