import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs, CatalogueLayout, CategoryGrid, ProductGrid } from "@/components/catalogue";
import { Spinner } from "@/components/ui";
import { getCategoryPage } from "@/lib/catalogue";

type Props = PageProps<"/category/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getCategoryPage((await params).slug);
  if (!page) return {};
  return {
    title: page.category.name,
    description: `Order custom ${page.category.name.toLowerCase()} online, delivered across Pakistan.`,
  };
}

export default function CategoryPage({ params }: Props) {
  return (
    <CatalogueLayout>
      <Suspense fallback={<Spinner />}>
        <Content params={params} />
      </Suspense>
    </CatalogueLayout>
  );
}

async function Content({ params }: Pick<Props, "params">) {
  const page = await getCategoryPage((await params).slug);
  if (!page) notFound();
  const { category, parent, children, products } = page;
  return (
    <>
      <Breadcrumbs
        items={[
          { name: "Home", href: "/" },
          ...(parent ? [{ name: parent.name, href: `/category/${parent.slug}` }] : []),
          { name: category.name },
        ]}
      />
      <h1 className="text-3xl font-bold tracking-tight">{category.name}</h1>
      {children.length > 0 && (
        <div className="mt-6">
          <CategoryGrid categories={children} />
        </div>
      )}
      {products.length > 0 ? (
        <section className="mt-8">
          {children.length > 0 && <h2 className="mb-4 text-xl font-bold">Products</h2>}
          <ProductGrid products={products} />
        </section>
      ) : (
        <p className="mt-8 text-muted">Products are coming soon.</p>
      )}
    </>
  );
}
