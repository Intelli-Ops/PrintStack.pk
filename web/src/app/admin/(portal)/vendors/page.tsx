import type { Metadata } from "next";
import Link from "next/link";
import { SearchBox } from "@/components/search-box";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import { formatDate, listVendors } from "@/lib/admin-queries";
import { formatPkPhone } from "@/lib/validation";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

export const metadata: Metadata = { title: "Vendors" };

export default async function VendorsPage({ searchParams }: PageProps<"/admin/vendors">) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q : undefined;
  const rows = await listVendors(query);

  return (
    <>
      <PageHeader
        title="Vendors"
        description="Vendors can't sign up themselves. Add them here and share their login details."
        actions={<ButtonLink href="/admin/vendors/new">Add vendor</ButtonLink>}
      />
      <SearchBox defaultValue={query} placeholder="Search name, city or email" />
      <Card className="overflow-x-auto p-0! sm:p-0!">
        {rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted">{query ? "No vendors match your search." : "No vendors yet."}</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Business</th>
                <th className="px-4 py-3 font-semibold">Contact</th>
                <th className="px-4 py-3 font-semibold">City</th>
                <th className="px-4 py-3 font-semibold">Login</th>
                <th className="px-4 py-3 font-semibold">Last login</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-canvas">
                  <td className="px-4 py-3">
                    <Link href={`/admin/vendors/${r.id}`} className="font-semibold text-ink hover:text-brand-700">
                      {r.businessName}
                    </Link>
                    <p className="text-xs text-muted">{r.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    {r.contactPerson}
                    <p className="text-xs text-muted">{formatPkPhone(r.phone)}</p>
                  </td>
                  <td className="px-4 py-3">{r.city}</td>
                  <td className="px-4 py-3">
                    {r.status === "active" ? <Badge tone="good">Active</Badge> : <Badge tone="bad">Disabled</Badge>}
                    {r.mustChangePassword && r.status === "active" && (
                      <p className="mt-1 text-xs text-muted">Hasn&apos;t set password</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted">{formatDate(r.lastLoginAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
