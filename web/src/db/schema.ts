/**
 * Database tables for PrintStack (Module 1: accounts and login, Module 2: catalogue).
 *
 * After changing this file run:
 *   npm run db:generate   -> writes a new SQL migration into /drizzle
 *   npm run db:migrate    -> applies it to the database in DATABASE_URL
 */
import { relations } from "drizzle-orm";
import {
  type AnyPgColumn,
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

/* ───────────────────────── Catalogue (Module 2) ─────────────────────────
 * Category -> sub-category -> product -> options -> option values.
 * All money is stored as whole paisa (Rs 3.50 = 350), so there are no rounding errors.
 */

/** 3D shape used for the preview in Module 3. "flat" is for cards, flyers, labels... */
export const mockupShape = pgEnum("mockup_shape", ["flat", "pizza_box", "folding_box", "mailer_box", "paper_bag", "cup"]);

/** Categories and sub-categories. A sub-category is a row with a parent; there are only two levels. */
export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    parentId: uuid("parent_id").references((): AnyPgColumn => categories.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    /** Used in the page address: /category/pizza-boxes. Doesn't change when renamed, so links keep working. */
    slug: text("slug").notNull(),
    /** File path in the Supabase "public-assets" bucket. */
    imagePath: text("image_path"),
    position: integer("position").default(0).notNull(),
    isHidden: boolean("is_hidden").default(false).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("categories_slug_unique").on(t.slug), index("categories_parent_idx").on(t.parentId)],
).enableRLS();

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Always a sub-category. */
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description").default("").notNull(),
    /** File paths in the "public-assets" bucket. The first one is the main photo. */
    images: text("images").array().default([]).notNull(),
    mockupShape: mockupShape("mockup_shape").default("flat").notNull(),
    /** Price of one piece before option extras. */
    basePricePaisa: integer("base_price_paisa").notNull(),
    minQuantity: integer("min_quantity").notNull(),
    /** Minimum 100 with step 50 allows 100, 150, 200... */
    quantityStep: integer("quantity_step").default(1).notNull(),
    leadTimeDays: integer("lead_time_days").notNull(),
    isHidden: boolean("is_hidden").default(false).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("products_slug_unique").on(t.slug), index("products_category_idx").on(t.categoryId)],
).enableRLS();

/** A choice on a product, e.g. "Size". Required options start on their first value. */
export const productOptions = pgTable(
  "product_options",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    isRequired: boolean("is_required").default(true).notNull(),
    position: integer("position").default(0).notNull(),
  },
  (t) => [index("product_options_product_idx").on(t.productId)],
).enableRLS();

/** One value of an option, e.g. "12 inch", and what it adds to the price of each piece. */
export const productOptionValues = pgTable(
  "product_option_values",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    optionId: uuid("option_id")
      .notNull()
      .references(() => productOptions.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    /** Can be negative (a cheaper choice). */
    extraPricePaisa: integer("extra_price_paisa").default(0).notNull(),
    position: integer("position").default(0).notNull(),
  },
  (t) => [index("product_option_values_option_idx").on(t.optionId)],
).enableRLS();

/** "From 1,001 pieces: 5% off". The highest matching row applies. */
export const quantityDiscounts = pgTable(
  "quantity_discounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    minQuantity: integer("min_quantity").notNull(),
    /** Hundredths of a percent: 5% = 500, 2.5% = 250. */
    discountBps: integer("discount_bps").notNull(),
  },
  (t) => [uniqueIndex("quantity_discounts_product_qty_unique").on(t.productId, t.minQuantity)],
).enableRLS();

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  options: many(productOptions),
  discounts: many(quantityDiscounts),
}));
export const productOptionsRelations = relations(productOptions, ({ one, many }) => ({
  product: one(products, { fields: [productOptions.productId], references: [products.id] }),
  values: many(productOptionValues),
}));
export const productOptionValuesRelations = relations(productOptionValues, ({ one }) => ({
  option: one(productOptions, { fields: [productOptionValues.optionId], references: [productOptions.id] }),
}));
export const quantityDiscountsRelations = relations(quantityDiscounts, ({ one }) => ({
  product: one(products, { fields: [quantityDiscounts.productId], references: [products.id] }),
}));

export type User = typeof users.$inferSelect;
export type Vendor = typeof vendors.$inferSelect;
export type Role = (typeof userRole.enumValues)[number];
export type OtpPurpose = (typeof otpPurpose.enumValues)[number];
export type Category = typeof categories.$inferSelect;
export type Product = typeof products.$inferSelect;
export type MockupShape = (typeof mockupShape.enumValues)[number];
