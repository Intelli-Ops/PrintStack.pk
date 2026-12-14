import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountControls, VendorForm } from "@/components/forms/admin-forms";
import { Badge, Card, PageHeader } from "@/components/ui";
import { formatDate, getVendor } from "@/lib/admin-queries";
import { formatPkPhone } from "@/lib/validation";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

export const metadata: Metadata = { title: "Vendor" };

export default async function VendorDetailPage({ params }: PageProps<"/admin/vendors/[id]">) {
  const { id } = await params;
  const row = await getVendor(id);
  if (!row) notFound();
  const { vendor, user } = row;

  return (
    <>
      <Link href="/admin/vendors" className="text-sm font-medium text-muted hover:text-ink">
        ← All vendors
      </Link>
      <div className="mt-3">
        <PageHeader
          title={vendor.businessName}
          description={
            <span className="flex flex-wrap items-center gap-2">
              {user.status === "active" ? <Badge tone="good">Login active</Badge> : <Badge tone="bad">Login disabled</Badge>}
              {user.mustChangePassword && <Badge>Waiting for first login</Badge>}
              <span>Last login: {formatDate(user.lastLoginAt)}</span>
            </span>
          }
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          <VendorForm
            vendor={{
              vendorId: vendor.id,
              businessName: vendor.businessName,
              contactPerson: vendor.contactPerson,
              email: user.email,
              phone: formatPkPhone(vendor.phone),
              city: vendor.city,
              address: vendor.address,
              notes: vendor.notes ?? "",
            }}
          />
        </Card>
        <Card className="h-fit">
          <h2 className="text-base font-bold">Login access</h2>
          <p className="mb-4 mt-1 text-sm text-muted">
            A disabled vendor can&apos;t log in and gets no new jobs. Their existing jobs stay visible to admins.
          </p>
          <AccountControls userId={user.id} status={user.status} canReset label={vendor.businessName} />
        </Card>
      </div>
    </>
  );
}
