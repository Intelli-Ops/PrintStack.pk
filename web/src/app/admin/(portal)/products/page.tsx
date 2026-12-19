import type { Metadata } from "next";
import Link from "next/link";
import { SearchBox } from "@/components/search-box";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import { listAdminProducts } from "@/lib/catalogue-admin";
import { formatRs } from "@/lib/pricing";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

export const metadata: Metadata = { title: "Products" };

export default async function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q : undefined;
  const rows = await listAdminProducts(query);

  return (
    <>
      <PageHeader
        title="Products"
        description="Everything customers can order."
        actions={<ButtonLink href="/admin/products/new">Add product</ButtonLink>}
      />
      <SearchBox defaultValue={query} placeholder="Search products" />
      <Card className="overflow-x-auto p-0! sm:p-0!">
        {rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted">{query ? "No products match your search." : "No products yet."}</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-4 py-3 font-semibold">From price</th>
                <th className="px-4 py-3 font-semibold">Minimum</th>
                <th className="px-4 py-3 font-semibold">Working days</th>
                <th className="px-4 py-3 font-semibold">Website</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((p) => (
                <tr key={p.id} className="hover:bg-canvas">
                  <td className="px-4 py-3">
                    <Link href={`/admin/products/${p.id}`} className="font-semibold text-ink hover:text-brand-700">
                      {p.name}
                    </Link>
                    <p className="text-xs text-muted">{p.categoryName}</p>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{formatRs(p.fromPaisa)}</td>
                  <td className="px-4 py-3 tabular-nums">{p.minQuantity.toLocaleString("en-US")}</td>
                  <td className="px-4 py-3 tabular-nums">{p.leadTimeDays}</td>
                  <td className="px-4 py-3">{p.isHidden ? <Badge>Hidden</Badge> : <Badge tone="good">Visible</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
