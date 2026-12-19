"use server";

import { and, asc, count, eq, inArray, isNull, notInArray } from "drizzle-orm";
import { updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { categories, mockupShape, productOptions, productOptionValues, products, quantityDiscounts } from "@/db/schema";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/dal";
import { CATALOGUE_TAG } from "@/lib/catalogue";
import { uniqueViolation } from "@/lib/db-errors";
import { fromPricePaisa, MAX_QUANTITY, parseRupees } from "@/lib/pricing";
import { deleteImages, IMAGE_PATH, imageUrl, uploadImage } from "@/lib/storage";

/*
 * Admin changes to the catalogue (SRS M2.1 - M2.3).
 * Anyone can call a Server Action, so each one checks the admin login and validates its input.
 */

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string; fields?: Record<string, string> };

const idSchema = z.uuid();
const imagePathSchema = z.string().regex(IMAGE_PATH, "Upload the photo again.");

/** Errors keyed by their place in the form, e.g. "options.0.values.1.label". */
function invalid(error: z.ZodError): Result<never> {
  const fields: Record<string, string> = {};
  for (const i of error.issues) fields[i.path.join(".")] ??= i.message;
  return { ok: false, error: "Please fix the fields marked in red.", fields };
}

/** "Pizza Boxes & Trays" -> "pizza-boxes-trays", with -2, -3... if it's already taken. */
async function freeSlug(table: typeof categories | typeof products, name: string): Promise<string> {
  const base =
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "item";
  const taken = new Set((await db.select({ slug: table.slug }).from(table)).map((r) => r.slug));
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/* ───────────────────────── Photos ───────────────────────── */

export async function uploadCataloguePhoto(formData: FormData): Promise<Result<{ path: string; url: string }>> {
  await requireAdmin();
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose a photo first." };
  const res = await uploadImage(file);
  return res.ok ? { ok: true, path: res.path, url: imageUrl(res.path) } : res;
}

/* ───────────────────────── Categories (M2.1) ───────────────────────── */

const categorySchema = z.object({
  id: idSchema.optional(),
  parentId: idSchema.nullable(),
  name: z.string().trim().min(2, "Enter a name.").max(60, "Use at most 60 characters."),
  imagePath: imagePathSchema.nullable(),
});

export async function saveCategory(input: z.input<typeof categorySchema>): Promise<Result> {
  const { user: admin } = await requireAdmin();
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { id, name, imagePath } = parsed.data;

  const existing = id ? await db.query.categories.findFirst({ where: eq(categories.id, id) }) : null;
  if (id && !existing) return { ok: false, error: "This category no longer exists." };
  // A category stays where it was created; only new ones choose a parent.
  const parentId = existing ? existing.parentId : parsed.data.parentId;
  if (!existing && parentId) {
    const parent = await db.query.categories.findFirst({ where: eq(categories.id, parentId) });
    if (!parent || parent.parentId) return { ok: false, error: "Sub-categories can only be added inside a main category." };
  }

  const siblings = await db
    .select()
    .from(categories)
    .where(parentId ? eq(categories.parentId, parentId) : isNull(categories.parentId));
  if (siblings.some((s) => s.id !== id && s.name.toLowerCase() === name.toLowerCase())) {
    return { ok: false, error: "Please fix the fields marked in red.", fields: { name: "This name is already used here." } };
  }

  if (existing) {
    await db.update(categories).set({ name, imagePath }).where(eq(categories.id, existing.id));
    if (existing.imagePath && existing.imagePath !== imagePath) await deleteImages([existing.imagePath]);
  } else {
    const position = Math.max(-1, ...siblings.map((s) => s.position)) + 1;
    try {
      await db.insert(categories).values({ parentId, name, imagePath, position, slug: await freeSlug(categories, name) });
    } catch (e) {
      if (uniqueViolation(e)) return { ok: false, error: "Someone else just added this. Please try again." };
      throw e;
    }
  }
  await audit(admin.id, existing ? "category.updated" : "category.created", null, { name });
  updateTag(CATALOGUE_TAG);
  return { ok: true };
}

export async function moveCategory(id: string, direction: "up" | "down"): Promise<Result> {
  await requireAdmin();
  const parsed = z.tuple([idSchema, z.enum(["up", "down"])]).safeParse([id, direction]);
  if (!parsed.success) return { ok: false, error: "Invalid request." };

  await db.transaction(async (tx) => {
    const [row] = await tx.select().from(categories).where(eq(categories.id, id));
    if (!row) return;
    const order = await tx
      .select({ id: categories.id, position: categories.position })
      .from(categories)
      .where(row.parentId ? eq(categories.parentId, row.parentId) : isNull(categories.parentId))
      .orderBy(asc(categories.position), asc(categories.name))
      .for("update");
    const from = order.findIndex((c) => c.id === id);
    const to = direction === "up" ? from - 1 : from + 1;
    if (to < 0 || to >= order.length) return;
    [order[from], order[to]] = [order[to], order[from]];
    for (const [position, c] of order.entries()) {
      if (c.position !== position) await tx.update(categories).set({ position }).where(eq(categories.id, c.id));
    }
  });
  updateTag(CATALOGUE_TAG);
  return { ok: true };
}

export async function setCategoryHidden(id: string, hidden: boolean): Promise<Result> {
  const { user: admin } = await requireAdmin();
  const parsed = z.tuple([idSchema, z.boolean()]).safeParse([id, hidden]);
  if (!parsed.success) return { ok: false, error: "Invalid request." };
  const [row] = await db.update(categories).set({ isHidden: hidden }).where(eq(categories.id, id)).returning();
  if (!row) return { ok: false, error: "This category no longer exists." };
  await audit(admin.id, hidden ? "category.hidden" : "category.shown", null, { name: row.name });
  updateTag(CATALOGUE_TAG);
  return { ok: true };
}

export async function deleteCategory(id: string): Promise<Result> {
  const { user: admin } = await requireAdmin();
  if (!idSchema.safeParse(id).success) return { ok: false, error: "Invalid request." };
  const [[sub], [prod]] = await Promise.all([
    db.select({ n: count() }).from(categories).where(eq(categories.parentId, id)),
    db.select({ n: count() }).from(products).where(eq(products.categoryId, id)),
  ]);
  if (sub.n > 0) return { ok: false, error: "Delete or move its sub-categories first, or hide it instead." };
  if (prod.n > 0) return { ok: false, error: "This sub-category has products in it, so it can't be deleted. Hide it instead." };
  // If a product is added at this exact moment, the database itself refuses the delete.
  const [row] = await db.delete(categories).where(eq(categories.id, id)).returning();
  if (!row) return { ok: false, error: "This category no longer exists." };
  if (row.imagePath) await deleteImages([row.imagePath]);
  await audit(admin.id, "category.deleted", null, { name: row.name });
  updateTag(CATALOGUE_TAG);
  return { ok: true };
}

/* ───────────────────────── Products (M2.2, M2.3) ───────────────────────── */

const MAX_PRICE_PAISA = 100_000_000; // Rs 1,000,000 per piece

const money = (message: string, min: number) =>
  z.string().transform((v, ctx) => {
    const paisa = parseRupees(v);
    if (paisa === null || paisa < min || paisa > MAX_PRICE_PAISA) {
      ctx.addIssue({ code: "custom", message });
      return z.NEVER;
    }
    return paisa;
  });
const wholeNumber = (message: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,9}$/, message)
    .transform(Number)
    .pipe(z.number().min(min, message).max(max, message));

const productSchema = z
  .object({
    id: idSchema.optional(),
    name: z.string().trim().min(2, "Enter the product name.").max(100, "Use at most 100 characters."),
    categoryId: z.uuid("Choose a sub-category."),
    description: z.string().trim().max(3000, "Use at most 3,000 characters."),
    mockupShape: z.enum(mockupShape.enumValues),
    basePrice: money("Enter a price like 45 or 3.50.", 1),
    minQuantity: wholeNumber("Enter a whole number, 1 or more.", 1, MAX_QUANTITY),
    quantityStep: wholeNumber("Enter a whole number, 1 or more.", 1, MAX_QUANTITY),
    leadTimeDays: wholeNumber("Enter 1 to 90 days.", 1, 90),
    isHidden: z.boolean(),
    images: z.array(imagePathSchema).max(8, "Add at most 8 photos."),
    options: z
      .array(
        z.object({
          id: idSchema.optional(),
          name: z.string().trim().min(1, "Enter a name, like Size.").max(40, "Use at most 40 characters."),
          isRequired: z.boolean(),
          values: z
            .array(
              z.object({
                id: idSchema.optional(),
                label: z.string().trim().min(1, "Enter a choice.").max(60, "Use at most 60 characters."),
                extraPrice: money("Enter an amount like 0, 1.50 or -2.", -MAX_PRICE_PAISA),
              }),
            )
            .min(1, "Add at least one choice.")
            .max(50, "Add at most 50 choices."),
        }),
      )
      .max(10, "Add at most 10 options."),
    discounts: z
      .array(
        z.object({
          minQuantity: wholeNumber("Enter a quantity.", 1, MAX_QUANTITY),
          percent: z
            .string()
            .trim()
            .regex(/^\d{1,2}(\.\d{1,2})?$/, "Enter a percentage like 5.")
            .transform((v) => Math.round(Number(v) * 100))
            .pipe(z.number().min(1, "Enter more than 0.").max(9000, "Use at most 90%.")),
        }),
      )
      .max(10, "Add at most 10 discounts."),
  })
  .superRefine((p, ctx) => {
    const duplicates = (names: string[], path: (i: number) => (string | number)[], message: string) =>
      names.forEach((n, i) => {
        if (names.findIndex((m) => m.toLowerCase() === n.toLowerCase()) < i) ctx.addIssue({ code: "custom", path: path(i), message });
      });
    duplicates(p.options.map((o) => o.name), (i) => ["options", i, "name"], "This option is already in the list.");
    p.options.forEach((o, oi) =>
      duplicates(o.values.map((v) => v.label), (vi) => ["options", oi, "values", vi, "label"], "This choice is already in the list."),
    );
    duplicates(p.discounts.map((d) => String(d.minQuantity)), (i) => ["discounts", i, "minQuantity"], "This quantity is already in the list.");
    const lowest = fromPricePaisa({
      basePricePaisa: p.basePrice,
      options: p.options.map((o) => ({ isRequired: o.isRequired, values: o.values.map((v) => ({ extraPricePaisa: v.extraPrice })) })),
    });
    if (lowest <= 0) ctx.addIssue({ code: "custom", path: ["basePrice"], message: "With the cheapest choices the price drops to zero or below." });
  });

export type ProductInput = z.input<typeof productSchema>;

export async function saveProduct(input: ProductInput): Promise<Result<{ id: string }>> {
  const { user: admin } = await requireAdmin();
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { id, options, discounts, basePrice, ...rest } = parsed.data;

  const category = await db.query.categories.findFirst({ where: eq(categories.id, rest.categoryId) });
  if (!category?.parentId) return { ok: false, error: "Please fix the fields marked in red.", fields: { categoryId: "Choose a sub-category." } };

  const existing = id ? await db.query.products.findFirst({ where: eq(products.id, id) }) : null;
  if (id && !existing) return { ok: false, error: "This product no longer exists." };
  const slug = existing?.slug ?? (await freeSlug(products, rest.name));
  const values = { ...rest, basePricePaisa: basePrice };

  let productId: string;
  try {
    productId = await db.transaction(async (tx) => {
      const [p] = existing
        ? await tx.update(products).set(values).where(eq(products.id, existing.id)).returning({ id: products.id })
        : await tx.insert(products).values({ ...values, slug }).returning({ id: products.id });

      /*
       * Keep the ids of options that are still there (carts and orders will point at them later),
       * remove the ones the admin deleted, and add the new ones. Ids that don't belong to this
       * product are ignored and treated as new.
       */
      const oldOptions = await tx.query.productOptions.findMany({ where: eq(productOptions.productId, p.id), with: { values: true } });
      const oldOptionIds = new Set(oldOptions.map((o) => o.id));
      const keepOptions = options.flatMap((o) => (o.id && oldOptionIds.has(o.id) ? [o.id] : []));
      await tx
        .delete(productOptions)
        .where(and(eq(productOptions.productId, p.id), keepOptions.length ? notInArray(productOptions.id, keepOptions) : undefined));

      for (const [position, o] of options.entries()) {
        const old = oldOptions.find((x) => x.id === o.id);
        const fields = { name: o.name, isRequired: o.isRequired, position };
        let optionId = old?.id;
        if (optionId) await tx.update(productOptions).set(fields).where(eq(productOptions.id, optionId));
        else [{ id: optionId }] = await tx.insert(productOptions).values({ ...fields, productId: p.id }).returning({ id: productOptions.id });

        const oldValueIds = new Set(old?.values.map((v) => v.id));
        const removed = [...oldValueIds].filter((v) => !o.values.some((n) => n.id === v));
        if (removed.length) await tx.delete(productOptionValues).where(inArray(productOptionValues.id, removed));
        const added = [];
        for (const [valuePosition, v] of o.values.entries()) {
          const valueFields = { label: v.label, extraPricePaisa: v.extraPrice, position: valuePosition };
          if (v.id && oldValueIds.has(v.id)) await tx.update(productOptionValues).set(valueFields).where(eq(productOptionValues.id, v.id));
          else added.push({ ...valueFields, optionId });
        }
        if (added.length) await tx.insert(productOptionValues).values(added);
      }

      await tx.delete(quantityDiscounts).where(eq(quantityDiscounts.productId, p.id));
      if (discounts.length) {
        await tx.insert(quantityDiscounts).values(discounts.map((d) => ({ productId: p.id, minQuantity: d.minQuantity, discountBps: d.percent })));
      }
      return p.id;
    });
  } catch (e) {
    if (uniqueViolation(e)) return { ok: false, error: "Someone else just saved a similar product. Please try again." };
    throw e;
  }

  if (existing) await deleteImages(existing.images.filter((path) => !rest.images.includes(path)));
  await audit(admin.id, existing ? "product.updated" : "product.created", null, { name: rest.name });
  updateTag(CATALOGUE_TAG);
  return { ok: true, id: productId };
}
