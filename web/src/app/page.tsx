import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { ButtonLink } from "@/components/ui";

const categories = ["Pizza & food boxes", "Paper bags", "Business cards", "Stickers & labels", "Flyers", "Packaging tape"];

export default function HomePage() {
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
              Upload your design, see it in 3D, pay online, and we&apos;ll get it printed by a trusted partner and delivered
              to your door.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/register">Create a free account</ButtonLink>
              <ButtonLink href="/login" variant="secondary">
                Log in
              </ButtonLink>
            </div>
          </div>
        </section>
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-lg font-bold text-ink">What you&apos;ll be able to order</h2>
          <p className="mt-1 text-sm text-muted">The full catalogue arrives with Module 2.</p>
          <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
            {categories.map((c) => (
              <li key={c} className="rounded-xl bg-canvas p-6 text-sm font-semibold text-ink ring-1 ring-line">
                {c}
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-4 py-6 text-sm text-muted sm:px-6">
          <span>© PrintStack.pk</span>
          <Link href="/vendor/login" className="hover:text-ink">
            Vendor login
          </Link>
        </div>
      </footer>
    </>
  );
}
