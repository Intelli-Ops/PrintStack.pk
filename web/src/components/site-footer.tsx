import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-4 py-6 text-sm text-muted sm:px-6">
        <span>© PrintStack.pk</span>
        <Link href="/vendor/login" className="hover:text-ink">
          Vendor login
        </Link>
      </div>
    </footer>
  );
}
