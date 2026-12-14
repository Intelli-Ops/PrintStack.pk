import { SiteHeader } from "@/components/site-header";

export const metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12">
        <h1 className="text-2xl font-bold">Terms of service</h1>
        <p className="mt-4 text-muted">The client will provide the terms of service before launch.</p>
      </main>
    </>
  );
}
