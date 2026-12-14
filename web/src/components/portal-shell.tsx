import type { ReactNode } from "react";
import { Suspense } from "react";
import { NavLinks, type NavItem } from "./nav-links";
import { Button, Logo } from "./ui";

/**
 * Sidebar + top bar layout for the vendor and admin portals.
 * The frame renders immediately; only the parts that need the logged-in user
 * (`user`, `extraNav`) wait for the session, inside their own Suspense boundaries.
 * Every page still checks the session itself on the server.
 */
export function PortalShell({
  label,
  homeHref,
  nav,
  extraNav,
  user,
  children,
}: {
  label: string;
  homeHref: string;
  nav: NavItem[];
  extraNav?: ReactNode;
  user: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-canvas md:flex-row">
      <aside className="flex shrink-0 flex-col border-b border-line bg-white md:w-64 md:border-b-0 md:border-r">
        <div className="flex h-16 items-center gap-3 px-5">
          <Logo className="h-8" href={homeHref} />
        </div>
        <p className="px-5 pb-2 text-[11px] font-bold uppercase tracking-widest text-brand-600">{label}</p>
        {/* NavLinks reads the URL to highlight the current page. */}
        <Suspense fallback={<NavLinks items={nav} static />}>
          <NavLinks items={nav} />
        </Suspense>
        {extraNav && <Suspense fallback={null}>{extraNav}</Suspense>}
        <div className="border-t border-line p-4 md:mt-auto">
          <Suspense fallback={<div className="h-20" />}>{user}</Suspense>
        </div>
      </aside>
      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 py-8 sm:px-8">{children}</main>
    </div>
  );
}

export function UserPanel({ name, detail, logout }: { name: string; detail: string; logout: () => Promise<void> }) {
  return (
    <div className="flex items-center justify-between gap-3 md:block">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-ink">{name}</p>
        <p className="truncate text-xs text-muted">{detail}</p>
      </div>
      <form action={logout} className="md:mt-3">
        <Button variant="secondary" full>
          Log out
        </Button>
      </form>
    </div>
  );
}
