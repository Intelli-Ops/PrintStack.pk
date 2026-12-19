/**
 * Fills an EMPTY catalogue with sample categories and products, so there is something to
 * click on before the client sends the real list. It never changes an existing catalogue.
 *
 *   npm run seed:catalogue
 *
 * Pizza box and business card: the base prices come from the SRS example. Every other price
 * here is made up. Replace them all in /admin/products before launch.
 */
import { count } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { categories, productOptions, productOptionValues, products, quantityDiscounts } from "../src/db/schema";

const tree: [name: string, subCategories: string[]][] = [
  ["Food and hospitality packaging", ["Pizza boxes", "Burger boxes", "Paper cups", "Food wraps", "Takeaway bags"]],
  ["Business stationery and books", ["Business cards", "Letterheads", "Envelopes", "Notebooks", "Bill books"]],
  ["Marketing and promotional", ["Flyers", "Brochures", "Posters", "Campaign stickers"]],
  ["Bakery and sweets", ["Cake boxes", "Mithai boxes", "Cupcake boxes"]],
  ["Labels and stickers", ["Product labels", "Roll labels", "Die-cut stickers"]],
  ["Retail and e-commerce packaging", ["Mailer boxes", "Shopping bags", "Product boxes"]],
  ["Large format", ["Flex banners", "Standees", "Panaflex", "Backdrops"]],
];

type Sample = Omit<typeof products.$inferInsert, "categoryId" | "slug"> & {
  category: string;
  options: { name: string; isRequired?: boolean; values: [label: string, extraPaisa: number][] }[];
  discounts?: [minQuantity: number, bps: number][];
};

const samples: Sample[] = [
  {
    name: "Pizza box",
    category: "Pizza boxes",
    description: "Strong corrugated pizza box printed with your own design.",
    mockupShape: "pizza_box",
    basePricePaisa: 4500,
    minQuantity: 100,
    quantityStep: 50,
    leadTimeDays: 5,
    options: [
      { name: "Size", values: [["12 inch", 0], ["10 inch", -500], ["14 inch", 800]] },
      { name: "Material", values: [["Kraft corrugated", 0], ["White corrugated", 200]] },
      { name: "Print sides", values: [["1 side", 0], ["2 sides", 600]] },
      { name: "Lamination", isRequired: false, values: [["Matte", 300], ["Gloss", 300]] },
    ],
    discounts: [[1001, 500]],
  },
  {
    name: "Business card",
    category: "Business cards",
    description: "3.5 x 2 inch cards on thick 350 gsm matte paper.",
    mockupShape: "flat",
    basePricePaisa: 500,
    minQuantity: 100,
    quantityStep: 100,
    leadTimeDays: 3,
    options: [{ name: "Print sides", values: [["1 side", 0], ["2 sides", 100]] }],
  },
  {
    name: "Flyer",
    category: "Flyers",
    description: "Full-colour flyers for offers, menus and events.",
    mockupShape: "flat",
    basePricePaisa: 800,
    minQuantity: 500,
    quantityStep: 500,
    leadTimeDays: 3,
    options: [{ name: "Size", values: [["A5", 0], ["A4", 600]] }],
  },
  {
    name: "Product label",
    category: "Product labels",
    description: "Sticky labels for jars, bottles and boxes.",
    mockupShape: "flat",
    basePricePaisa: 350,
    minQuantity: 500,
    quantityStep: 100,
    leadTimeDays: 4,
    options: [{ name: "Finish", values: [["Matte", 0], ["Gloss", 50]] }],
  },
];

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

async function main() {
  const client = postgres(process.env.DATABASE_URL_MIGRATE || process.env.DATABASE_URL!, { prepare: false, max: 1 });
  try {
    await drizzle(client).transaction(async (tx) => {
      const [{ n }] = await tx.select({ n: count() }).from(categories);
      if (n > 0) {
        console.log("The catalogue already has categories, so nothing was changed.");
        return;
      }

      const subIds = new Map<string, string>();
      for (const [position, [name, subs]] of tree.entries()) {
        const [parent] = await tx.insert(categories).values({ name, slug: slug(name), position }).returning({ id: categories.id });
        const rows = await tx
          .insert(categories)
          .values(subs.map((s, i) => ({ name: s, slug: slug(s), position: i, parentId: parent.id })))
          .returning({ id: categories.id, name: categories.name });
        for (const r of rows) subIds.set(r.name, r.id);
      }

      for (const { category, options, discounts, ...p } of samples) {
        const [row] = await tx
          .insert(products)
          .values({ ...p, slug: slug(p.name), categoryId: subIds.get(category)! })
          .returning({ id: products.id });
        for (const [position, o] of options.entries()) {
          const [opt] = await tx
            .insert(productOptions)
            .values({ productId: row.id, name: o.name, isRequired: o.isRequired ?? true, position })
            .returning({ id: productOptions.id });
          await tx
            .insert(productOptionValues)
            .values(o.values.map(([label, extraPricePaisa], i) => ({ optionId: opt.id, label, extraPricePaisa, position: i })));
        }
        if (discounts) {
          await tx
            .insert(quantityDiscounts)
            .values(discounts.map(([minQuantity, discountBps]) => ({ productId: row.id, minQuantity, discountBps })));
        }
      }
      console.log(`Added ${tree.length} categories, ${subIds.size} sub-categories and ${samples.length} sample products.`);
    });
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
