import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogueLayout, ProductGrid } from "@/components/catalogue";
import { Button, cx, inputClass, Spinner } from "@/components/ui";
import { getCategoryTree, searchProducts } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Products", robots: { index: false } };

type Props = PageProps<"/search">;

export default function SearchPage({ searchParams }: Props) {
  return (
    <CatalogueLayout>
      <h1 className="text-3xl font-bold tracking-tight">Products</h1>
      <Suspense fallback={<Spinner />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </CatalogueLayout>
  );
}

async function Results({ searchParams }: Pick<Props, "searchParams">) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const category = typeof params.category === "string" ? params.category : "";
  const [tree, products] = await Promise.all([getCategoryTree(), searchProducts(q, category || undefined)]);
  return (
    <>
      {/* Plain GET form: the search is in the URL, so it can be shared. */}
      <form role="search" className="mt-6 flex flex-wrap gap-3" key={`${q}|${category}`}>
        <input
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Pizza box, business card…"
          aria-label="Product name"
          className={cx(inputClass(), "sm:max-w-sm")}
        />
        <select name="category" defaultValue={category} aria-label="Category" className={cx(inputClass(), "sm:max-w-64")}>
          <option value="">All categories</option>
          {tree.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <Button>Search</Button>
      </form>
      <p className="my-6 text-sm text-muted" role="status">
        {products.length === 0
          ? "No products found. Try a shorter word or another category."
          : `${products.length === 1 ? "1 product" : `${products.length} products`}${q ? ` for “${q}”` : ""}`}
      </p>
      <ProductGrid products={products} />
    </>
  );
}
