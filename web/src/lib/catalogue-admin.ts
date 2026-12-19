import "server-only";
import { asc, count, eq, ilike } from "drizzle-orm";
import { db } from "@/db";
import { categories, productOptions, productOptionValues, products, quantityDiscounts } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/dal";
import { fromPricePaisa, paisaToInput } from "./pricing";
import { imageUrl } from "./storage";

/* Like admin-queries.ts: each function checks the admin session itself. Includes hidden items. */

export type AdminCategory = {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  image: { path: string; url: string } | null;
  isHidden: boolean;
  productCount: number;
};
export type AdminCategoryNode = AdminCategory & { children: AdminCategory[] };

export async function listAdminCategories(): Promise<AdminCategoryNode[]> {
  await requireAdmin();
  const [rows, counts] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.position), asc(categories.name)),
    db.select({ id: products.categoryId, n: count() }).from(products).groupBy(products.categoryId),
  ]);
  const productCount = new Map(counts.map((c) => [c.id, c.n]));
  const all: AdminCategory[] = rows.map((c) => ({
    id: c.id,
    parentId: c.parentId,
    name: c.name,
    slug: c.slug,
    image: c.imagePath ? { path: c.imagePath, url: imageUrl(c.imagePath) } : null,
    isHidden: c.isHidden,
    productCount: productCount.get(c.id) ?? 0,
  }));
  return all.filter((c) => !c.parentId).map((c) => ({ ...c, children: all.filter((s) => s.parentId === c.id) }));
}

export async function listAdminProducts(q?: string) {
  await requireAdmin();
  const rows = await db.query.products.findMany({
    where: q?.trim() ? ilike(products.name, `%${q.trim()}%`) : undefined,
    with: { category: true, options: { with: { values: true } } },
    orderBy: asc(products.name),
  });
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    categoryName: p.category.name,
    imageUrl: p.images[0] ? imageUrl(p.images[0]) : null,
    fromPaisa: fromPricePaisa(p),
    minQuantity: p.minQuantity,
    leadTimeDays: p.leadTimeDays,
    isHidden: p.isHidden,
  }));
}

/** The product as the edit form needs it: everything as text. */
export async function getAdminProduct(id: string) {
  await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const p = await db.query.products.findFirst({
    where: eq(products.id, id),
    with: {
      options: { orderBy: asc(productOptions.position), with: { values: { orderBy: asc(productOptionValues.position) } } },
      discounts: { orderBy: asc(quantityDiscounts.minQuantity) },
    },
  });
  if (!p) return null;
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    categoryId: p.categoryId,
    description: p.description,
    mockupShape: p.mockupShape,
    basePrice: paisaToInput(p.basePricePaisa),
    minQuantity: String(p.minQuantity),
    quantityStep: String(p.quantityStep),
    leadTimeDays: String(p.leadTimeDays),
    isHidden: p.isHidden,
    images: p.images.map((path) => ({ path, url: imageUrl(path) })),
    options: p.options.map((o) => ({
      id: o.id,
      name: o.name,
      isRequired: o.isRequired,
      values: o.values.map((v) => ({ id: v.id, label: v.label, extraPrice: paisaToInput(v.extraPricePaisa) })),
    })),
    discounts: p.discounts.map((d) => ({ minQuantity: String(d.minQuantity), percent: String(d.discountBps / 100) })),
  };
}
