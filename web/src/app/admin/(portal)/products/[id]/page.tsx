import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/forms/product-form";
import { ButtonLink, PageHeader } from "@/components/ui";
import { getAdminProduct, listAdminCategories } from "@/lib/catalogue-admin";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  const { id } = await params;
  const [product, categories] = await Promise.all([getAdminProduct(id), listAdminCategories()]);
  if (!product) notFound();

  return (
    <>
      <Link href="/admin/products" className="text-sm font-medium text-muted hover:text-ink">
        ← All products
      </Link>
      <div className="mt-3">
        <PageHeader
          title={product.name}
          actions={
            !product.isHidden && (
              <ButtonLink href={`/product/${product.slug}`} variant="secondary">
                View on website
              </ButtonLink>
            )
          }
        />
      </div>
      <ProductForm key={product.id} product={product} categories={categories} />
    </>
  );
}
