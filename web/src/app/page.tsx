import { CategoryGrid } from "@/components/catalogue";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ButtonLink } from "@/components/ui";
import { getCategoryTree } from "@/lib/catalogue";

export default async function HomePage() {
  const categories = await getCategoryTree();
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <section className="bg-gradient-to-b from-brand-50 to-white">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
            <p className="text-sm font-bold uppercase tracking-widest text-brand-600">Printing made effortless</p>
            <h1 className="mt-4 max-w-2xl text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
              Custom printing for your business, delivered across Pakistan.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted">
              Upload your design, see it in 3D, pay online, and get it delivered to your door.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/search">Browse products</ButtonLink>
              <ButtonLink href="/register" variant="secondary">
                Create a free account
              </ButtonLink>
            </div>
          </div>
        </section>
        {categories.length > 0 && (
          <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 className="mb-6 text-2xl font-bold tracking-tight text-ink">What would you like to print?</h2>
            <CategoryGrid categories={categories} />
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
