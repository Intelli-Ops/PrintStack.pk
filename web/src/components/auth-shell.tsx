import Image from "next/image";
import type { ReactNode } from "react";
import { Logo } from "./ui";

/** Two-column layout used by every login / sign-up page. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  badge,
  aside = "customer",
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  badge?: string;
  aside?: "customer" | "vendor" | "admin";
}) {
  const asideText = {
    customer: {
      heading: "Printing made effortless",
      points: [
        "Boxes, bags, cards and labels for your business",
        "See your design in 3D before you pay",
        "Printed by trusted partners, delivered to your door",
      ],
    },
    vendor: {
      heading: "PrintStack partner portal",
      points: ["Receive print jobs with ready-to-print files", "Update job status as you go", "Get paid on time"],
    },
    admin: {
      heading: "PrintStack admin",
      points: ["Orders, vendors and customers in one place", "Every login is confirmed by email code"],
    },
  }[aside];

  return (
    <div className="flex min-h-screen flex-1">
      <aside className="relative hidden w-[42%] max-w-xl flex-col justify-between overflow-hidden bg-brand-900 p-12 text-white lg:flex">
        <div className="absolute -right-24 -top-24 size-96 rounded-full bg-brand-600/40 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 size-96 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <Image src="/logo-mark.png" alt="" width={48} height={48} className="rounded-lg bg-white/95 p-1.5" />
          <span className="text-xl font-extrabold tracking-tight">
            Print<span className="text-brand-300">Stack</span>
            <span className="font-medium text-brand-300">.pk</span>
          </span>
        </div>
        <div className="relative">
          <h2 className="text-3xl font-bold leading-tight">{asideText.heading}</h2>
          <ul className="mt-6 space-y-3 text-brand-100">
            {asideText.points.map((p) => (
              <li key={p} className="flex gap-3">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-300" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-brand-300">© PrintStack.pk</p>
      </aside>

      <main className="flex flex-1 flex-col items-center justify-center bg-canvas px-4 py-10 sm:px-6">
        <div className="w-full max-w-md">
          <div className="mb-8 flex justify-center lg:justify-start">
            <Logo className="h-11" />
          </div>
          {badge && (
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-brand-600">{badge}</p>
          )}
          <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-muted">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
