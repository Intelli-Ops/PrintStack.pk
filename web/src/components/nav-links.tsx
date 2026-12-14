"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "./ui";

export type NavItem = { href: string; label: string; exact?: boolean };

export function NavLinks({ items, static: isStatic }: { items: NavItem[]; static?: boolean }) {
  return isStatic ? <Links items={items} pathname="" /> : <ActiveLinks items={items} />;
}

function ActiveLinks({ items }: { items: NavItem[] }) {
  return <Links items={items} pathname={usePathname()} />;
}

function Links({ items, pathname }: { items: NavItem[]; pathname: string }) {
  return (
    <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible">
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-brand-50 text-brand-800" : "text-muted hover:bg-canvas hover:text-ink",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
