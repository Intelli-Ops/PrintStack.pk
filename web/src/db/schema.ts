/**
 * Database tables for PrintStack (Module 1: accounts and login).
 *
 * After changing this file run:
 *   npm run db:generate   -> writes a new SQL migration into /drizzle
 *   npm run db:migrate    -> applies it to the database in DATABASE_URL
 */
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date());

export const userRole = pgEnum("user_role", ["customer", "vendor", "admin"]);
export const userStatus = pgEnum("user_status", ["active", "disabled"]);
export const otpPurpose = pgEnum("otp_purpose", [
  "register", // verify email during customer sign-up (M1.2)
  "login", // customer login with email + code (M1.4)
  "reset_password", // forgot password (M1.5)
  "admin_login", // second step of every admin login (M1.7)
  "change_email", // verify a new email address (M1.8)
]);

/*
 * Every table has Row Level Security ON with no policies. Supabase exposes the "public"
 * schema through its REST API; with RLS on, nobody can read these tables that way.
 * The app connects as the table owner (printstack_app), which RLS does not restrict.
 */

/** One row per person who can log in: customers, vendors and admins. */
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    role: userRole("role").notNull(),
    /** Only the first admin (created by the setup script) is the owner. */
    isOwner: boolean("is_owner").default(false).notNull(),
    status: userStatus("status").default("active").notNull(),
    fullName: text("full_name").notNull(),
    /** Always stored lower-case. */
    email: text("email").notNull(),
    /** Customers only. Stored as 03XXXXXXXXX. Vendor phone lives in `vendors`. */
    phone: text("phone"),
    /** Customers only. Stored as 12345-1234567-1. */
    cnic: text("cnic"),
    businessName: text("business_name"),
    passwordHash: text("password_hash").notNull(),
    /** Set when an admin creates the account or resets the password. */
    mustChangePassword: boolean("must_change_password").default(false).notNull(),
    failedLoginCount: integer("failed_login_count").default(0).notNull(),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdById: uuid("created_by_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("users_email_unique").on(t.email),
    uniqueIndex("users_phone_unique").on(t.phone),
    uniqueIndex("users_cnic_unique").on(t.cnic),
    index("users_role_idx").on(t.role),
  ],
).enableRLS();

/** Business details of a vendor (Module 6 will add pricing, capabilities etc.). */
export const vendors = pgTable(
  "vendors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    businessName: text("business_name").notNull(),
    contactPerson: text("contact_person").notNull(),
    phone: text("phone").notNull(),
    city: text("city").notNull(),
    address: text("address").notNull(),
    notes: text("notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("vendors_user_unique").on(t.userId)],
).enableRLS();

/**
 * Logged-in sessions. The browser keeps a random token in a cookie;
 * we only store its SHA-256 hash here, so a database leak can't be used to log in.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(), // sha256(token)
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    rememberMe: boolean("remember_me").default(false).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
    userAgent: text("user_agent"),
    ip: text("ip"),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
).enableRLS();

/** A customer sign-up waiting for its email code. Becomes a `users` row once verified. */
export const pendingRegistrations = pgTable(
  "pending_registrations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    cnic: text("cnic").notNull(),
    businessName: text("business_name"),
    passwordHash: text("password_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("pending_registrations_email_unique").on(t.email)],
).enableRLS();

/** 6-digit email codes. Only an HMAC of the code is stored. */
export const otpCodes = pgTable(
  "otp_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    purpose: otpPurpose("purpose").notNull(),
    /** Where the code was sent (lower-case). */
    email: text("email").notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    pendingRegistrationId: uuid("pending_registration_id").references(
      () => pendingRegistrations.id,
      { onDelete: "cascade" },
    ),
    codeHash: text("code_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("otp_codes_lookup_idx").on(t.purpose, t.email, t.createdAt)],
).enableRLS();

/**
 * Counters for rate limits and lock-outs, e.g. "5 wrong codes -> locked 30 min"
 * or "max 20 login attempts per IP per 15 min".
 */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").default(0).notNull(),
  windowStart: timestamp("window_start", { withTimezone: true }).defaultNow().notNull(),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
}).enableRLS();

/** Who did what in the admin portal (create vendor, disable account, reset password...). */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetUserId: uuid("target_user_id").references(() => users.id, { onDelete: "set null" }),
    details: jsonb("details"),
    ip: text("ip"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_logs_target_idx").on(t.targetUserId)],
).enableRLS();

export type User = typeof users.$inferSelect;
export type Vendor = typeof vendors.$inferSelect;
export type Role = (typeof userRole.enumValues)[number];
export type OtpPurpose = (typeof otpPurpose.enumValues)[number];
