import Link from "next/link";
import { Suspense } from "react";
import { getSession } from "@/lib/auth/dal";
import { ButtonLink, inputClass, Logo } from "./ui";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <Logo className="h-8 shrink-0 sm:h-10" />
        <form action="/search" role="search" className="hidden max-w-sm flex-1 md:block">
          <input name="q" type="search" placeholder="Search products" aria-label="Search products" className={inputClass()} />
        </form>
        <Link href="/search" aria-label="Search products" className="ml-auto rounded-lg p-2 text-brand-700 hover:bg-brand-50 md:hidden">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="size-5" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
          </svg>
        </Link>
        {/* Reads the login cookie, so it streams in after the rest of the page. */}
        <Suspense fallback={<div className="h-9 w-40" />}>
          <AccountLinks />
        </Suspense>
      </div>
    </header>
  );
}

async function AccountLinks() {
  const session = await getSession("customer");
  if (session) {
    return (
      <Link href="/account" className="flex items-center gap-2 text-sm font-semibold text-ink hover:text-brand-700">
        <span className="flex size-8 items-center justify-center rounded-full bg-brand-100 text-brand-700">
          {session.user.fullName.charAt(0).toUpperCase()}
        </span>
        My account
      </Link>
    );
  }
  return (
    <nav className="flex shrink-0 items-center gap-1 whitespace-nowrap sm:gap-2">
      <ButtonLink href="/login" variant="ghost" className="px-3! max-[359px]:hidden sm:px-4!">
        Log in
      </ButtonLink>
      <ButtonLink href="/register" className="px-3! sm:px-4!">
        Sign up
      </ButtonLink>
    </nav>
  );
}
