import type { Metadata } from "next";
import { SearchBox } from "@/components/search-box";
import { Badge, Card, PageHeader } from "@/components/ui";
import { formatDate, listCustomers } from "@/lib/admin-queries";
import { formatPkPhone } from "@/lib/validation";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q : undefined;
  const rows = await listCustomers(query);

  return (
    <>
      <PageHeader title="Customers" description="Customers sign up on the website and verify their email with a code." />
      <SearchBox defaultValue={query} placeholder="Search name, email, phone or CNIC" />
      <Card className="overflow-x-auto p-0! sm:p-0!">
        {rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted">{query ? "No customers match your search." : "No customers yet."}</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Mobile</th>
                <th className="px-4 py-3 font-semibold">CNIC</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink">{r.fullName}</p>
                    <p className="text-xs text-muted">
                      {r.email}
                      {r.businessName ? ` · ${r.businessName}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3">{formatPkPhone(r.phone)}</td>
                  <td className="px-4 py-3 font-mono text-xs">{r.cnic}</td>
                  <td className="px-4 py-3">
                    {r.status === "active" ? <Badge tone="good">Active</Badge> : <Badge tone="bad">Disabled</Badge>}
                  </td>
                  <td className="px-4 py-3 text-muted">{formatDate(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
