"use server";

import { and, eq, gt } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { otpCodes, pendingRegistrations, users } from "@/db/schema";
import { keepValues, safeNext, type ActionState } from "@/lib/action-state";
import { AUTH, HOME_PATHS, type Portal } from "@/lib/auth/config";
import { hashPassword } from "@/lib/auth/crypto";
import { checkPassword, ipLimit } from "@/lib/auth/login";
import { issueOtp, verifyOtp } from "@/lib/auth/otp";
import { createSession, destroyCurrentSession, revokeSessions } from "@/lib/auth/session";
import { uniqueViolation } from "@/lib/db-errors";
import { passwordChangedEmail, sendEmail } from "@/lib/email";
import {
  businessNameSchema,
  cnicSchema,
  emailSchema,
  fieldErrors,
  formToObject,
  fullNameSchema,
  otpSchema,
  passwordSchema,
  phoneSchema,
} from "@/lib/validation";

const checkbox = z.string().optional().transform((v) => v === "on" || v === "true");

/* ───────────────────────── Customer sign-up (M1.1, M1.2) ───────────────────────── */

const registerSchema = z
  .object({
    fullName: fullNameSchema,
    email: emailSchema,
    phone: phoneSchema,
    cnic: cnicSchema,
    businessName: z.string().default("").pipe(businessNameSchema),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords don't match.",
  });

export async function registerStart(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = formToObject(formData);
  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: keepValues(raw) };
  const d = parsed.data;

  const limited = await ipLimit("register", 10, 3600);
  if (limited) return { error: limited, values: keepValues(raw) };

  // A mobile number, CNIC or email can belong to only one account.
  const taken: Record<string, string> = {};
  const [byEmail, byPhone, byCnic] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.email, d.email), columns: { id: true } }),
    db.query.users.findFirst({ where: eq(users.phone, d.phone), columns: { id: true } }),
    db.query.users.findFirst({ where: eq(users.cnic, d.cnic), columns: { id: true } }),
  ]);
  if (byEmail) taken.email = "An account with this email already exists. Try logging in.";
  if (byPhone) taken.phone = "This mobile number is already registered.";
  if (byCnic) taken.cnic = "This CNIC is already registered.";
  if (Object.keys(taken).length) return { fieldErrors: taken, values: keepValues(raw) };

  const values = {
    email: d.email,
    fullName: d.fullName,
    phone: d.phone,
    cnic: d.cnic,
    businessName: d.businessName,
    passwordHash: await hashPassword(d.password),
    expiresAt: new Date(Date.now() + AUTH.pendingRegistrationHours * 3600_000),
  };
  // One pending sign-up per email: submitting again updates it (and keeps the code limits).
  const [pending] = await db
    .insert(pendingRegistrations)
    .values(values)
    .onConflictDoUpdate({ target: pendingRegistrations.email, set: values })
    .returning({ id: pendingRegistrations.id });

  const sent = await issueOtp("register", d.email, { pendingRegistrationId: pending.id, toName: d.fullName });
  if (!sent.ok) return { error: sent.error, values: keepValues(raw) };

  return {
    step: "verify",
    // Kept so "Change details" can refill the form (passwords are never sent back).
    data: { pendingId: pending.id, email: d.email, fullName: d.fullName, phone: d.phone, cnic: d.cnic, businessName: d.businessName ?? "" },
  };
}

const verifySchema = z.object({ pendingId: z.uuid(), email: emailSchema, code: otpSchema });

export async function registerVerify(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = formToObject(formData);
  const parsed = verifySchema.safeParse(raw);
  const data = { pendingId: raw.pendingId ?? "", email: raw.email ?? "" };
  if (!parsed.success) return { step: "verify", data, fieldErrors: fieldErrors(parsed.error) };
  const { pendingId, email, code } = parsed.data;

  const pending = await db.query.pendingRegistrations.findFirst({
    where: and(
      eq(pendingRegistrations.id, pendingId),
      eq(pendingRegistrations.email, email),
      gt(pendingRegistrations.expiresAt, new Date()),
    ),
  });
  if (!pending) return { error: "This sign-up has expired. Please fill in the form again." };

  const result = await verifyOtp("register", email, code);
  if (!result.ok) return { step: "verify", data, error: result.error };
  if (result.pendingRegistrationId !== pending.id) {
    return { step: "verify", data, error: "That code is for an older sign-up. Use the latest email." };
  }

  let userId: string;
  try {
    userId = await db.transaction(async (tx) => {
      const [u] = await tx
        .insert(users)
        .values({
          role: "customer",
          fullName: pending.fullName,
          email: pending.email,
          phone: pending.phone,
          cnic: pending.cnic,
          businessName: pending.businessName,
          passwordHash: pending.passwordHash,
        })
        .returning({ id: users.id });
      await tx.delete(pendingRegistrations).where(eq(pendingRegistrations.id, pending.id));
      return u.id;
    });
  } catch (e) {
    if (uniqueViolation(e)) {
      return { error: "This email, mobile number or CNIC was registered meanwhile. Try logging in instead." };
    }
    throw e;
  }

  await createSession(userId, "customer", false);
  redirect("/account");
}

export async function registerResend(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = formToObject(formData);
  const data = { pendingId: raw.pendingId ?? "", email: raw.email ?? "" };
  const parsed = z.object({ pendingId: z.uuid(), email: emailSchema }).safeParse(raw);
  if (!parsed.success) return { error: "This sign-up has expired. Please fill in the form again." };
  const pending = await db.query.pendingRegistrations.findFirst({
    where: and(
      eq(pendingRegistrations.id, parsed.data.pendingId),
      eq(pendingRegistrations.email, parsed.data.email),
      gt(pendingRegistrations.expiresAt, new Date()),
    ),
  });
  if (!pending) return { error: "This sign-up has expired. Please fill in the form again." };
  const sent = await issueOtp("register", pending.email, { pendingRegistrationId: pending.id, toName: pending.fullName });
  if (!sent.ok) return { step: "verify", data, error: sent.error };
  return { step: "verify", data, success: `We sent a new code to ${pending.email}.` };
}

/* ───────────────────────── Login (M1.4) ───────────────────────── */

const passwordLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
  remember: checkbox,
  next: z.string().optional(),
});

async function passwordLogin(portal: "customer" | "vendor", formData: FormData): Promise<ActionState> {
  const raw = formToObject(formData);
  const parsed = passwordLoginSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: keepValues(raw) };
  const { email, password, remember, next } = parsed.data;

  const result = await checkPassword(portal, email, password);
  if (!result.ok) return { error: result.error, values: keepValues(raw) };

  await createSession(result.user.id, portal, remember);
  if (portal === "vendor" && result.user.mustChangePassword) redirect("/vendor/change-password");
  redirect(safeNext(next, HOME_PATHS[portal], portal === "vendor" ? "/vendor" : "/"));
}

export async function customerLogin(_prev: ActionState, formData: FormData) {
  return passwordLogin("customer", formData);
}

export async function vendorLogin(_prev: ActionState, formData: FormData) {
  return passwordLogin("vendor", formData);
}

/** Customer login with an email code instead of a password. */
export async function loginCodeStart(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = formToObject(formData);
  const parsed = z.object({ email: emailSchema, remember: checkbox, next: z.string().optional() }).safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: keepValues(raw) };
  const { email, remember, next } = parsed.data;

  const limited = await ipLimit("login-code", 10, 3600);
  if (limited) return { error: limited, values: keepValues(raw) };

  const data = { email, remember: remember ? "on" : "", next: next ?? "" };
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  // Same answer whether or not the account exists, so emails can't be probed.
  if (user && user.role === "customer" && user.status === "active") {
    const sent = await issueOtp("login", email, { userId: user.id, toName: user.fullName });
    if (!sent.ok) return { error: sent.error, values: keepValues(raw) };
  }
  return { step: "verify", data };
}

export async function loginCodeVerify(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = formToObject(formData);
  const data = { email: raw.email ?? "", remember: raw.remember ?? "", next: raw.next ?? "" };
  const parsed = z.object({ email: emailSchema, code: otpSchema, remember: checkbox }).safeParse(raw);
  if (!parsed.success) return { step: "verify", data, fieldErrors: fieldErrors(parsed.error) };

  const result = await verifyOtp("login", parsed.data.email, parsed.data.code);
  if (!result.ok || !result.userId) return { step: "verify", data, error: result.ok ? "Invalid code." : result.error };

  const user = await db.query.users.findFirst({ where: eq(users.id, result.userId) });
  if (!user || user.role !== "customer" || user.status !== "active") {
    return { error: "This account can't log in. Please contact PrintStack." };
  }
  await createSession(user.id, "customer", parsed.data.remember);
  redirect(safeNext(data.next, "/account"));
}

export async function customerLogout() {
  await destroyCurrentSession("customer");
  redirect("/login");
}

export async function vendorLogout() {
  await destroyCurrentSession("vendor");
  redirect("/vendor/login");
}

export async function adminLogout() {
  await destroyCurrentSession("admin");
  redirect("/admin/login");
}

/* ───────────────────────── Forgot password (M1.5) ───────────────────────── */

async function resetStart(portal: Portal, formData: FormData): Promise<ActionState> {
  const raw = formToObject(formData);
  const parsed = z.object({ email: emailSchema }).safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: keepValues(raw) };
  const { email } = parsed.data;

  const limited = await ipLimit("reset", 10, 3600);
  if (limited) return { error: limited, values: keepValues(raw) };

  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (user && user.role === portal && user.status === "active") {
    const sent = await issueOtp("reset_password", email, { userId: user.id, toName: user.fullName });
    if (!sent.ok) return { error: sent.error, values: keepValues(raw) };
  }
  return { step: "verify", data: { email } };
}

const resetFinishSchema = z
  .object({ email: emailSchema, code: otpSchema, password: passwordSchema, confirmPassword: z.string() })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Passwords don't match." });

async function resetFinish(portal: Portal, formData: FormData): Promise<ActionState> {
  const raw = formToObject(formData);
  const data = { email: raw.email ?? "" };
  const parsed = resetFinishSchema.safeParse(raw);
  if (!parsed.success) return { step: "verify", data, fieldErrors: fieldErrors(parsed.error) };
  const { email, code, password } = parsed.data;

  const result = await verifyOtp("reset_password", email, code);
  if (!result.ok || !result.userId) return { step: "verify", data, error: result.ok ? "Invalid code." : result.error };

  const user = await db.query.users.findFirst({ where: eq(users.id, result.userId) });
  if (!user || user.role !== portal) return { error: "This account can't be reset here." };

  await db
    .update(users)
    .set({ passwordHash: await hashPassword(password), failedLoginCount: 0, lockedUntil: null, mustChangePassword: false })
    .where(eq(users.id, user.id));
  // After a reset, all logged-in sessions are signed out.
  await revokeSessions(user.id);
  await sendEmail({ to: user.email, toName: user.fullName, ...passwordChangedEmail(user.fullName, "reset") }).catch(() => {});

  return { step: "done", success: "Your password has been changed. You can now log in with the new password." };
}

export async function customerResetStart(_p: ActionState, f: FormData) {
  return resetStart("customer", f);
}
export async function customerResetFinish(_p: ActionState, f: FormData) {
  return resetFinish("customer", f);
}
export async function vendorResetStart(_p: ActionState, f: FormData) {
  return resetStart("vendor", f);
}
export async function vendorResetFinish(_p: ActionState, f: FormData) {
  return resetFinish("vendor", f);
}

/* ───────────────────────── Admin login: password + email code every time (M1.7) ───────────────────────── */

export async function adminLoginStart(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = formToObject(formData);
  const parsed = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password.") }).safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: keepValues(raw) };

  const result = await checkPassword("admin", parsed.data.email, parsed.data.password);
  if (!result.ok) return { error: result.error, values: keepValues(raw) };

  const sent = await issueOtp("admin_login", result.user.email, { userId: result.user.id, toName: result.user.fullName });
  if (!sent.ok) return { error: sent.error, values: keepValues(raw) };
  return { step: "verify", data: { email: result.user.email, challenge: sent.otpId } };
}

export async function adminLoginVerify(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = formToObject(formData);
  const data = { email: raw.email ?? "", challenge: raw.challenge ?? "" };
  const parsed = z.object({ email: emailSchema, challenge: z.uuid(), code: otpSchema }).safeParse(raw);
  if (!parsed.success) return { step: "verify", data, fieldErrors: fieldErrors(parsed.error) };

  const result = await verifyOtp("admin_login", parsed.data.email, parsed.data.code, { otpId: parsed.data.challenge });
  if (!result.ok || !result.userId) return { step: "verify", data, error: result.ok ? "Invalid code." : result.error };

  const user = await db.query.users.findFirst({ where: eq(users.id, result.userId) });
  if (!user || user.role !== "admin" || user.status !== "active") return { error: "This account can't log in." };

  await createSession(user.id, "admin", false);
  redirect(user.mustChangePassword ? "/admin/change-password" : "/admin");
}

/** Sends a new admin code. Only works for someone who passed the password step in the last 30 minutes. */
export async function adminLoginResend(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = formToObject(formData);
  const data = { email: raw.email ?? "", challenge: raw.challenge ?? "" };
  const parsed = z.object({ email: emailSchema, challenge: z.uuid() }).safeParse(raw);
  if (!parsed.success) return { error: "Please log in again." };

  const previous = await db.query.otpCodes.findFirst({
    where: and(
      eq(otpCodes.id, parsed.data.challenge),
      eq(otpCodes.purpose, "admin_login"),
      eq(otpCodes.email, parsed.data.email),
      gt(otpCodes.createdAt, new Date(Date.now() - 30 * 60_000)),
    ),
  });
  if (!previous?.userId) return { error: "Your login attempt has expired. Please log in again." };

  const sent = await issueOtp("admin_login", parsed.data.email, { userId: previous.userId });
  if (!sent.ok) return { step: "verify", data, error: sent.error };
  return { step: "verify", data: { ...data, challenge: sent.otpId }, success: "We sent a new code." };
}
