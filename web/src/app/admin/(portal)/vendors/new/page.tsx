import type { Metadata } from "next";
import { VendorForm } from "@/components/forms/admin-forms";
import { Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/dal";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

export const metadata: Metadata = { title: "Add vendor" };

export default async function NewVendorPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader
        title="Add vendor"
        description="Enter the details the vendor gave you. You'll get a temporary password to share with them."
      />
      <Card className="max-w-3xl">
        <VendorForm />
      </Card>
    </>
  );
}
