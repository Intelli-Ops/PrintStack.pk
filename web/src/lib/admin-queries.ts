import "server-only";
import { and, count, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { users, vendors } from "@/db/schema";
import { requireAdmin, requireOwner } from "@/lib/auth/dal";

/* Each function checks the admin session itself, so it is safe wherever it's called. */

export async function getOverviewCounts() {
  await requireAdmin();
  const rows = await db
    .select({ role: users.role, status: users.status, n: count() })
    .from(users)
    .groupBy(users.role, users.status);
  const get = (role: string, status?: string) =>
    rows.filter((r) => r.role === role && (!status || r.status === status)).reduce((s, r) => s + r.n, 0);
  return {
    customers: get("customer"),
    vendorsActive: get("vendor", "active"),
    vendorsDisabled: get("vendor", "disabled"),
    admins: get("admin"),
  };
}

export async function listVendors(q?: string) {
  await requireAdmin();
  const term = q?.trim() ? `%${q.trim()}%` : null;
  return db
    .select({
      id: vendors.id,
      businessName: vendors.businessName,
      contactPerson: vendors.contactPerson,
      phone: vendors.phone,
      city: vendors.city,
      email: users.email,
      status: users.status,
      lastLoginAt: users.lastLoginAt,
      mustChangePassword: users.mustChangePassword,
    })
    .from(vendors)
    .innerJoin(users, eq(vendors.userId, users.id))
    .where(
      term
        ? or(ilike(vendors.businessName, term), ilike(vendors.city, term), ilike(users.email, term), ilike(vendors.contactPerson, term))
        : undefined,
    )
    .orderBy(desc(vendors.createdAt));
}

export async function getVendor(id: string) {
  await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = await db
    .select({ vendor: vendors, user: users })
    .from(vendors)
    .innerJoin(users, eq(vendors.userId, users.id))
    .where(eq(vendors.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export async function listCustomers(q?: string) {
  await requireAdmin();
  const term = q?.trim() ? `%${q.trim()}%` : null;
  return db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
      cnic: users.cnic,
      businessName: users.businessName,
      status: users.status,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(
      and(
        eq(users.role, "customer"),
        term
          ? or(ilike(users.fullName, term), ilike(users.email, term), ilike(users.phone, term), ilike(users.cnic, term), ilike(users.businessName, term))
          : undefined,
      ),
    )
    .orderBy(desc(users.createdAt))
    .limit(200);
}

export async function listAdmins() {
  await requireOwner();
  return db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      isOwner: users.isOwner,
      status: users.status,
      lastLoginAt: users.lastLoginAt,
      mustChangePassword: users.mustChangePassword,
    })
    .from(users)
    .where(eq(users.role, "admin"))
    .orderBy(desc(users.isOwner), users.createdAt);
}

export function formatDate(d: Date | null): string {
  if (!d) return "Never";
  return d.toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });
}
