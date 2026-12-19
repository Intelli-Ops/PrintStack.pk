import type { Metadata } from "next";
import { CategoryManager } from "@/components/forms/category-manager";
import { PageHeader } from "@/components/ui";
import { listAdminCategories } from "@/lib/catalogue-admin";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const tree = await listAdminCategories();
  return (
    <>
      <PageHeader
        title="Categories"
        description="Customers see them in this order. Hiding one also hides everything inside it."
      />
      <CategoryManager tree={tree} />
    </>
  );
}
