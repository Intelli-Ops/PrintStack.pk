import Link from "next/link";
import { Suspense } from "react";
import { getSession } from "@/lib/auth/dal";
import { ButtonLink, Logo } from "./ui";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo className="h-9" />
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
    <nav className="flex items-center gap-2">
      <ButtonLink href="/login" variant="ghost">
        Log in
      </ButtonLink>
      <ButtonLink href="/register">Sign up</ButtonLink>
    </nav>
  );
}
