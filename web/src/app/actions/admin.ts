"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { users, vendors } from "@/db/schema";
import { keepValues, type ActionState } from "@/lib/action-state";
import { audit } from "@/lib/audit";
import { generateTempPassword, hashPassword } from "@/lib/auth/crypto";
import { getSession } from "@/lib/auth/dal";
import { revokeSessions } from "@/lib/auth/session";
import { uniqueViolation } from "@/lib/db-errors";
import { emailSchema, fieldErrors, formToObject, fullNameSchema, passwordSchema, phoneSchema } from "@/lib/validation";

/** Every admin action starts here: must be a logged-in admin who has set their own password. */
async function adminOrLogin() {
  const s = await getSession("admin");
  if (!s) redirect("/admin/login");
  if (s.user.mustChangePassword) redirect("/admin/change-password");
  return s.user;
}

async function ownerOrHome() {
  const admin = await adminOrLogin();
  if (!admin.isOwner) redirect("/admin");
  return admin;
}

const tempPasswordField = z
  .string()
  .trim()
  .transform((v) => (v === "" ? generateTempPassword() : v))
  .pipe(passwordSchema);

/* ───────────────────────── Vendors (M1.6) ───────────────────────── */

const vendorSchema = z.object({
  businessName: z.string().trim().min(2, "Enter the business name.").max(120),
  contactPerson: fullNameSchema,
  email: emailSchema,
  phone: phoneSchema,
  city: z.string().trim().min(2, "Enter the city.").max(60),
  address: z.string().trim().min(5, "Enter the full address.").max(300),
  notes: z
    .string()
    .trim()
    .max(1000)
    .default("")
    .transform((v) => v || null),
});

export async function createVendor(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await adminOrLogin();
  const raw = formToObject(formData);
  const parsed = vendorSchema.extend({ tempPassword: tempPasswordField }).safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: keepValues(raw) };
  const { tempPassword, ...v } = parsed.data;

  let vendorId: string;
  try {
    vendorId = await db.transaction(async (tx) => {
      const [u] = await tx
        .insert(users)
        .values({
          role: "vendor",
          fullName: v.contactPerson,
          email: v.email,
          businessName: v.businessName,
          passwordHash: await hashPassword(tempPassword),
          mustChangePassword: true,
          createdById: admin.id,
        })
        .returning({ id: users.id });
      const [row] = await tx
        .insert(vendors)
        .values({ userId: u.id, ...v })
        .returning({ id: vendors.id });
      return row.id;
    });
  } catch (e) {
    if (uniqueViolation(e)) {
      return { fieldErrors: { email: "An account with this email already exists." }, values: keepValues(raw) };
    }
    throw e;
  }

  const vendor = await db.query.vendors.findFirst({ where: eq(vendors.id, vendorId) });
  await audit(admin.id, "vendor.created", vendor!.userId, { businessName: v.businessName });
  revalidatePath("/admin/vendors");
  return {
    step: "created",
    success: `${v.businessName} has been created.`,
    data: { vendorId, email: v.email, tempPassword },
  };
}

export async function updateVendor(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await adminOrLogin();
  const raw = formToObject(formData);
  const parsed = vendorSchema.extend({ vendorId: z.uuid() }).safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: keepValues(raw) };
  const { vendorId, ...v } = parsed.data;

  const vendor = await db.query.vendors.findFirst({ where: eq(vendors.id, vendorId) });
  if (!vendor) return { error: "Vendor not found." };

  try {
    await db.transaction(async (tx) => {
      await tx.update(vendors).set(v).where(eq(vendors.id, vendorId));
      await tx
        .update(users)
        .set({ email: v.email, fullName: v.contactPerson, businessName: v.businessName })
        .where(eq(users.id, vendor.userId));
    });
  } catch (e) {
    if (uniqueViolation(e)) {
      return { fieldErrors: { email: "Another account already uses this email." }, values: keepValues(raw) };
    }
    throw e;
  }
  await audit(admin.id, "vendor.updated", vendor.userId);
  revalidatePath(`/admin/vendors/${vendorId}`);
  return { success: "Vendor details saved.", values: keepValues(raw) };
}

/** Disable / enable a login (vendor or customer). Disabled accounts are signed out immediately. */
export async function setAccountStatus(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await adminOrLogin();
  const parsed = z
    .object({ userId: z.uuid(), status: z.enum(["active", "disabled"]) })
    .safeParse(formToObject(formData));
  if (!parsed.success) return { error: "Invalid request." };
  const { userId, status } = parsed.data;

  const target = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!target) return { error: "Account not found." };
  if (target.role === "admin") {
    // Only the owner manages admins, and nobody can disable the owner.
    if (!admin.isOwner) return { error: "Only the owner can change admin accounts." };
    if (target.isOwner || target.id === admin.id) return { error: "The owner account can't be disabled." };
  }

  await db.update(users).set({ status }).where(eq(users.id, userId));
  if (status === "disabled") await revokeSessions(userId);
  await audit(admin.id, `${target.role}.${status === "disabled" ? "disabled" : "enabled"}`, userId);
  revalidatePath("/admin", "layout");
  return { success: status === "disabled" ? "Login disabled. The account has been signed out." : "Login enabled." };
}

/** Sets a new temporary password; the user must change it at next login. */
export async function resetAccountPassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await adminOrLogin();
  const parsed = z.object({ userId: z.uuid() }).safeParse(formToObject(formData));
  if (!parsed.success) return { error: "Invalid request." };

  const target = await db.query.users.findFirst({ where: eq(users.id, parsed.data.userId) });
  if (!target || target.role === "customer") {
    return { error: "Customers reset their own password with 'Forgot password'." };
  }
  if (target.role === "admin" && (!admin.isOwner || target.isOwner)) {
    return { error: "Only the owner can reset other admins' passwords." };
  }

  const tempPassword = generateTempPassword();
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(tempPassword), mustChangePassword: true, failedLoginCount: 0, lockedUntil: null })
    .where(eq(users.id, target.id));
  await revokeSessions(target.id);
  await audit(admin.id, `${target.role}.password_reset`, target.id);
  return { step: "reset", data: { tempPassword, email: target.email } };
}

/* ───────────────────────── Admins: owner only (M1.7) ───────────────────────── */

export async function createAdmin(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const owner = await ownerOrHome();
  const raw = formToObject(formData);
  const parsed = z
    .object({ fullName: fullNameSchema, email: emailSchema, tempPassword: tempPasswordField })
    .safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: keepValues(raw) };
  const { fullName, email, tempPassword } = parsed.data;

  let adminId: string;
  try {
    const [u] = await db
      .insert(users)
      .values({
        role: "admin",
        fullName,
        email,
        passwordHash: await hashPassword(tempPassword),
        mustChangePassword: true,
        createdById: owner.id,
      })
      .returning({ id: users.id });
    adminId = u.id;
  } catch (e) {
    if (uniqueViolation(e)) return { fieldErrors: { email: "An account with this email already exists." }, values: keepValues(raw) };
    throw e;
  }
  await audit(owner.id, "admin.created", adminId);
  revalidatePath("/admin/admins");
  return { step: "created", data: { email, tempPassword }, success: `${fullName} can now log in.` };
}

