import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { getOverviewCounts } from "@/lib/admin-queries";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

export const metadata: Metadata = { title: "Admin overview" };

export default async function AdminOverviewPage() {
  const c = await getOverviewCounts();
  const tiles = [
    { label: "Customers", value: c.customers, href: "/admin/customers" },
    { label: "Active vendors", value: c.vendorsActive, href: "/admin/vendors", sub: c.vendorsDisabled ? `${c.vendorsDisabled} disabled` : undefined },
    { label: "Admins", value: c.admins },
  ];
  return (
    <>
      <PageHeader
        title="Overview"
        description="Orders, payments and cases will appear here as later modules are built."
        actions={<ButtonLink href="/admin/vendors/new">Add vendor</ButtonLink>}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        {tiles.map((t) => (
          <Card key={t.label} className="p-5 sm:p-6">
            <p className="text-sm text-muted">{t.label}</p>
            <p className="mt-1 text-3xl font-bold tabular-nums text-ink">{t.value}</p>
            {t.sub && <p className="mt-1 text-xs text-muted">{t.sub}</p>}
            {t.href && (
              <Link href={t.href} className="mt-3 inline-block text-sm font-semibold text-brand-700 hover:text-brand-900">
                View →
              </Link>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
