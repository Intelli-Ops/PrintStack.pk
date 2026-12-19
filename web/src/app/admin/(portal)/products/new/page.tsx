import type { Metadata } from "next";
import { ProductForm } from "@/components/forms/product-form";
import { Alert, PageHeader } from "@/components/ui";
import { listAdminCategories } from "@/lib/catalogue-admin";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

export const metadata: Metadata = { title: "Add product" };

export default async function NewProductPage() {
  const categories = await listAdminCategories();
  return (
    <>
      <PageHeader title="Add product" />
      {categories.some((c) => c.children.length > 0) ? (
        <ProductForm categories={categories} />
      ) : (
        <Alert tone="info">Add a category and a sub-category first. Every product belongs to a sub-category.</Alert>
      )}
    </>
  );
}
