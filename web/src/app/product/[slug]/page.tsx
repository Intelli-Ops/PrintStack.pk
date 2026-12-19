import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs, CatalogueLayout, CataloguePhoto, workingDays } from "@/components/catalogue";
import { PriceCalculator } from "@/components/price-calculator";
import { Spinner } from "@/components/ui";
import { getProductPage } from "@/lib/catalogue";
import { formatRs } from "@/lib/pricing";

type Props = PageProps<"/product/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProductPage((await params).slug);
  if (!p) return {};
  return {
    title: p.name,
    description: p.description.slice(0, 160) || `Order custom ${p.name} online from ${formatRs(p.fromPaisa)} per piece.`,
  };
}

export default function ProductPage({ params }: Props) {
  return (
    <CatalogueLayout>
      <Suspense fallback={<Spinner />}>
        <Content params={params} />
      </Suspense>
    </CatalogueLayout>
  );
}

async function Content({ params }: Pick<Props, "params">) {
  const { slug } = await params;
  const p = await getProductPage(slug);
  if (!p) notFound();
  const [main = null, ...more] = p.images;
  return (
    <>
      <Breadcrumbs
        items={[
          { name: "Home", href: "/" },
          { name: p.parent.name, href: `/category/${p.parent.slug}` },
          { name: p.category.name, href: `/category/${p.category.slug}` },
          { name: p.name },
        ]}
      />
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl ring-1 ring-line">
            <CataloguePhoto url={main} alt={p.name} sizes="(max-width: 1024px) 100vw, 560px" priority />
          </div>
          {more.length > 0 && (
            <ul className="grid grid-cols-3 gap-4">
              {more.map((url, i) => (
                <li key={url} className="overflow-hidden rounded-xl ring-1 ring-line">
                  <CataloguePhoto url={url} alt={`${p.name}, photo ${i + 2}`} sizes="200px" />
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{p.name}</h1>
          <p className="mt-2 text-sm text-muted">
            From {formatRs(p.fromPaisa)} per piece · Ready in {workingDays(p.leadTimeDays)}
          </p>
          {p.description && <p className="mt-4 whitespace-pre-line text-muted">{p.description}</p>}
          <div className="mt-8">
            <PriceCalculator key={slug} rules={p.rules} />
          </div>
          <p className="mt-4 text-sm text-muted">Online ordering opens soon.</p>
        </div>
      </div>
    </>
  );
}
