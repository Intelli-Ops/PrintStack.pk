import type { Metadata } from "next";
import type { ReactNode } from "react";
import { adminLogout } from "@/app/actions/auth";
import { NavLinks } from "@/components/nav-links";
import { PortalShell, UserPanel } from "@/components/portal-shell";
import { getSession, requireAdmin } from "@/lib/auth/dal";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

export const metadata: Metadata = { robots: { index: false } };

const nav = [
  { href: "/admin", label: "Overview", exact: true },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/vendors", label: "Vendors" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/account", label: "My account" },
];

export default function AdminPortalLayout({ children }: { children: ReactNode }) {
  return (
    <PortalShell label="Admin" homeHref="/admin" nav={nav} extraNav={<OwnerNav />} user={<AdminUser />}>
      {children}
    </PortalShell>
  );
}

/** "Admins" menu item, only for the owner. */
async function OwnerNav() {
  const s = await getSession("admin");
  if (!s?.user.isOwner) return null;
  return <NavLinks items={[{ href: "/admin/admins", label: "Admins · owner" }]} />;
}

async function AdminUser() {
  const { user } = await requireAdmin();
  return <UserPanel name={user.fullName} detail={user.email} logout={adminLogout} />;
}
