import type { ReactNode } from "react";
import { vendorLogout } from "@/app/actions/auth";
import { PortalShell, UserPanel } from "@/components/portal-shell";
import { requireVendor } from "@/lib/auth/dal";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

const nav = [
  { href: "/vendor", label: "Jobs", exact: true },
  { href: "/vendor/account", label: "Account" },
];

export default function VendorPortalLayout({ children }: { children: ReactNode }) {
  return (
    <PortalShell label="Vendor portal" homeHref="/vendor" nav={nav} user={<VendorUser />}>
      {children}
    </PortalShell>
  );
}

async function VendorUser() {
  const { user } = await requireVendor();
  return <UserPanel name={user.businessName ?? user.fullName} detail={user.email} logout={vendorLogout} />;
}
