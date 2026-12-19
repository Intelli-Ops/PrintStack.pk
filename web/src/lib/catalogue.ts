import "server-only";
import { and, asc, eq, ilike, inArray, or } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { categories, productOptions, productOptionValues, products, quantityDiscounts } from "@/db/schema";
import { fromPricePaisa, type PriceRules } from "./pricing";
import { imageUrl } from "./storage";

/**
 * What customers see. Hidden categories and products never leave the server.
 * Results are cached; every admin change calls updateTag(CATALOGUE_TAG), so edits show up right away.
 */
export const CATALOGUE_TAG = "catalogue";

export type CategoryLink = { id: string; name: string; slug: string; imageUrl: string | null };
export type CategoryNode = CategoryLink & { children: CategoryLink[] };
export type ProductCardData = {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  categoryName: string;
  fromPaisa: number;
  leadTimeDays: number;
};

export async function getCategoryTree(): Promise<CategoryNode[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOGUE_TAG);
  const rows = await db.select().from(categories).where(eq(categories.isHidden, false)).orderBy(asc(categories.position), asc(categories.name));
  const link = (c: (typeof rows)[number]): CategoryLink => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    imageUrl: c.imagePath && imageUrl(c.imagePath),
  });
  // Sub-categories of a hidden category have no visible parent here, so they disappear too.
  return rows.filter((c) => !c.parentId).map((c) => ({ ...link(c), children: rows.filter((s) => s.parentId === c.id).map(link) }));
}

async function findProductCards(categoryIds: string[], nameLike?: string, categoryIdsMatchingName: string[] = []): Promise<ProductCardData[]> {
  if (!categoryIds.length) return [];
  const rows = await db.query.products.findMany({
    where: and(
      eq(products.isHidden, false),
      inArray(products.categoryId, categoryIds),
      nameLike
        ? or(ilike(products.name, nameLike), categoryIdsMatchingName.length ? inArray(products.categoryId, categoryIdsMatchingName) : undefined)
        : undefined,
    ),
    with: { category: true, options: { with: { values: true } } },
    orderBy: asc(products.name),
    limit: 200,
  });
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    imageUrl: p.images[0] ? imageUrl(p.images[0]) : null,
    categoryName: p.category.name,
    fromPaisa: fromPricePaisa(p),
    leadTimeDays: p.leadTimeDays,
  }));
}

export async function getCategoryPage(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOGUE_TAG);
  const tree = await getCategoryTree();
  for (const parent of tree) {
    if (parent.slug === slug) {
      return { category: parent, parent: null, children: parent.children, products: await findProductCards(parent.children.map((c) => c.id)) };
    }
    const child = parent.children.find((c) => c.slug === slug);
    if (child) return { category: child, parent, children: [], products: await findProductCards([child.id]) };
  }
  return null;
}

export async function getProductPage(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOGUE_TAG);
  const p = await db.query.products.findFirst({
    where: and(eq(products.slug, slug), eq(products.isHidden, false)),
    with: {
      options: { orderBy: asc(productOptions.position), with: { values: { orderBy: asc(productOptionValues.position) } } },
      discounts: { orderBy: asc(quantityDiscounts.minQuantity) },
    },
  });
  if (!p) return null;
  const parent = (await getCategoryTree()).find((c) => c.children.some((s) => s.id === p.categoryId));
  const category = parent?.children.find((s) => s.id === p.categoryId);
  if (!parent || !category) return null; // its category is hidden

  const rules: PriceRules = {
    basePricePaisa: p.basePricePaisa,
    minQuantity: p.minQuantity,
    quantityStep: p.quantityStep,
    options: p.options.map((o) => ({
      id: o.id,
      name: o.name,
      isRequired: o.isRequired,
      values: o.values.map((v) => ({ id: v.id, label: v.label, extraPricePaisa: v.extraPricePaisa })),
    })),
    discounts: p.discounts.map((d) => ({ minQuantity: d.minQuantity, discountBps: d.discountBps })),
  };
  return {
    name: p.name,
    description: p.description,
    images: p.images.map(imageUrl),
    leadTimeDays: p.leadTimeDays,
    fromPaisa: fromPricePaisa(p),
    rules,
    category,
    parent,
  };
}

/** Finds products by name, or by the name of their category ("cards" finds everything in Business cards). */
export async function searchProducts(q: string, categorySlug?: string): Promise<ProductCardData[]> {
  const tree = await getCategoryTree();
  const groups = categorySlug ? tree.filter((c) => c.slug === categorySlug) : tree;
  const term = q.trim().slice(0, 100);
  const ids = groups.flatMap((c) => c.children.map((s) => s.id));
  if (!term) return findProductCards(ids);

  const lower = term.toLowerCase();
  const byCategory = groups.flatMap((c) =>
    c.children.filter((s) => s.name.toLowerCase().includes(lower) || c.name.toLowerCase().includes(lower)).map((s) => s.id),
  );
  // "%" and "_" are wildcards in SQL; escape them so they are searched for literally.
  return findProductCards(ids, `%${term.replace(/[\\%_]/g, "\\$&")}%`, byCategory);
}
