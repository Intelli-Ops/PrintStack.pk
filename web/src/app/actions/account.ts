"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { keepValues, type ActionState } from "@/lib/action-state";
import { audit } from "@/lib/audit";
import { HOME_PATHS, type Portal } from "@/lib/auth/config";
import { hashPassword, verifyPassword } from "@/lib/auth/crypto";
import { getSession } from "@/lib/auth/dal";
import { issueOtp, verifyOtp } from "@/lib/auth/otp";
import { revokeSessions } from "@/lib/auth/session";
import { uniqueViolation } from "@/lib/db-errors";
import { passwordChangedEmail, sendEmail } from "@/lib/email";
import {
  businessNameSchema,
  emailSchema,
  fieldErrors,
  formToObject,
  fullNameSchema,
  otpSchema,
  passwordSchema,
  phoneSchema,
} from "@/lib/validation";

/** Re-checks the session inside every action: never trust the browser. */
async function sessionOrLogin(portal: Portal) {
  const s = await getSession(portal);
  if (!s) redirect(portal === "customer" ? "/login" : `/${portal}/login`);
  return s;
}

/* ───────── Customer profile (M1.8) ───────── */

const profileSchema = z.object({
  fullName: fullNameSchema,
  businessName: z.string().default("").pipe(businessNameSchema),
  phone: phoneSchema,
});

export async function updateProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await sessionOrLogin("customer");
  const raw = formToObject(formData);
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: keepValues(raw) };

  const phoneOwner = await db.query.users.findFirst({
    where: and(eq(users.phone, parsed.data.phone), ne(users.id, user.id)),
    columns: { id: true },
  });
  if (phoneOwner) return { fieldErrors: { phone: "This mobile number is used by another account." }, values: keepValues(raw) };

  await db.update(users).set(parsed.data).where(eq(users.id, user.id));
  revalidatePath("/account");
  return { success: "Profile saved." };
}

/* ───────── Change password (all portals) ───────── */

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Passwords don't match." })
  .refine((d) => d.password !== d.currentPassword, { path: ["password"], message: "Choose a password you haven't used here." });

async function changePassword(portal: Portal, formData: FormData): Promise<ActionState> {
  const { user, sessionId } = await sessionOrLogin(portal);
  const parsed = changePasswordSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  if (!(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
    return { fieldErrors: { currentPassword: "Current password is wrong." } };
  }

  const wasForced = user.mustChangePassword;
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(parsed.data.password), mustChangePassword: false })
    .where(eq(users.id, user.id));
  await revokeSessions(user.id, sessionId);
  await sendEmail({ to: user.email, toName: user.fullName, ...passwordChangedEmail(user.fullName) }).catch(() => {});

  if (wasForced) redirect(HOME_PATHS[portal]);
  return { success: "Password changed. Other devices have been signed out." };
}

export async function customerChangePassword(_p: ActionState, f: FormData) {
  return changePassword("customer", f);
}
export async function vendorChangePassword(_p: ActionState, f: FormData) {
  return changePassword("vendor", f);
}
export async function adminChangePassword(_p: ActionState, f: FormData) {
  return changePassword("admin", f);
}

/* ───────── Change email: verify the new address with a code (M1.8) ───────── */

export async function changeEmailStart(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await sessionOrLogin("customer");
  const raw = formToObject(formData);
  const parsed = z.object({ newEmail: emailSchema, password: z.string().min(1, "Enter your password.") }).safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: keepValues(raw) };
  const { newEmail, password } = parsed.data;

  if (newEmail === user.email) return { fieldErrors: { newEmail: "This is already your email." }, values: keepValues(raw) };
  if (!(await verifyPassword(password, user.passwordHash))) {
    return { fieldErrors: { password: "Password is wrong." }, values: keepValues(raw) };
  }
  const taken = await db.query.users.findFirst({ where: eq(users.email, newEmail), columns: { id: true } });
  if (taken) return { fieldErrors: { newEmail: "Another account already uses this email." }, values: keepValues(raw) };

  const sent = await issueOtp("change_email", newEmail, { userId: user.id, toName: user.fullName });
  if (!sent.ok) return { error: sent.error, values: keepValues(raw) };
  return { step: "verify", data: { newEmail } };
}

export async function changeEmailVerify(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await sessionOrLogin("customer");
  const raw = formToObject(formData);
  const data = { newEmail: raw.newEmail ?? "" };
  const parsed = z.object({ newEmail: emailSchema, code: otpSchema }).safeParse(raw);
  if (!parsed.success) return { step: "verify", data, fieldErrors: fieldErrors(parsed.error) };

  const result = await verifyOtp("change_email", parsed.data.newEmail, parsed.data.code);
  if (!result.ok) return { step: "verify", data, error: result.error };
  if (result.userId !== user.id) return { step: "verify", data, error: "That code was not sent to this account." };

  try {
    await db.update(users).set({ email: parsed.data.newEmail }).where(eq(users.id, user.id));
  } catch (e) {
    if (uniqueViolation(e)) return { error: "Another account started using this email. Try a different one." };
    throw e;
  }
  await audit(user.id, "customer.email_changed", user.id, { from: user.email, to: parsed.data.newEmail });
  revalidatePath("/account");
  return { success: `Your login email is now ${parsed.data.newEmail}.` };
}

/* ───────── Sign out other devices ───────── */

async function signOutOtherDevices(portal: Portal): Promise<ActionState> {
  const { user, sessionId } = await sessionOrLogin(portal);
  await revokeSessions(user.id, sessionId);
  return { success: "All other devices have been signed out." };
}

export async function customerSignOutOthers() {
  return signOutOtherDevices("customer");
}
