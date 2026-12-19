/** Cards and layout shared by the customer catalogue pages. */
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { CategoryLink, ProductCardData } from "@/lib/catalogue";
import { formatRs } from "@/lib/pricing";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export function CatalogueLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">{children}</main>
      <SiteFooter />
    </>
  );
}

/** A photo, or our logo mark on a soft background when there isn't one yet. */
export function CataloguePhoto({
  url,
  alt,
  sizes,
  priority,
}: {
  url: string | null;
  alt: string;
  sizes: string;
  priority?: boolean;
}) {
  return (
    <div className="relative aspect-[4/3] overflow-hidden bg-brand-50">
      {url ? (
        <Image src={url} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <Image src="/logo-mark.svg" alt="" width={446} height={446} className="absolute inset-0 m-auto size-1/3 opacity-25" />
      )}
    </div>
  );
}

const CARD = "group block h-full overflow-hidden rounded-xl bg-white ring-1 ring-line transition-shadow hover:shadow-md";
const GRID = "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4";
const CARD_SIZES = "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 280px";

export function CategoryGrid({ categories }: { categories: CategoryLink[] }) {
  return (
    <ul className={GRID}>
      {categories.map((c) => (
        <li key={c.id}>
          <Link href={`/category/${c.slug}`} className={CARD}>
            <CataloguePhoto url={c.imageUrl} alt="" sizes={CARD_SIZES} />
            <p className="p-4 text-sm font-semibold text-ink group-hover:text-brand-700">{c.name}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ProductGrid({ products }: { products: ProductCardData[] }) {
  return (
    <ul className={GRID}>
      {products.map((p) => (
        <li key={p.id}>
          <Link href={`/product/${p.slug}`} className={CARD}>
            <CataloguePhoto url={p.imageUrl} alt="" sizes={CARD_SIZES} />
            <div className="p-4">
              <p className="text-xs text-muted">{p.categoryName}</p>
              <p className="mt-0.5 font-semibold text-ink group-hover:text-brand-700">{p.name}</p>
              <p className="mt-2 text-sm text-ink">
                from <span className="font-semibold">{formatRs(p.fromPaisa)}</span> per piece
              </p>
              <p className="mt-1 text-xs text-muted">Ready in {workingDays(p.leadTimeDays)}</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function workingDays(n: number): string {
  return n === 1 ? "1 working day" : `${n} working days`;
}

export function Breadcrumbs({ items }: { items: { name: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
      <ol className="flex flex-wrap gap-x-2">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2">
            {i > 0 && <span aria-hidden>/</span>}
            {item.href ? (
              <Link href={item.href} className="hover:text-brand-700">
                {item.name}
              </Link>
            ) : (
              <span aria-current="page" className="text-ink">
                {item.name}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
