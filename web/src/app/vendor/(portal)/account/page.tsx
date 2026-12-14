import type { Metadata } from "next";
import { vendorChangePassword } from "@/app/actions/account";
import { ChangePasswordForm } from "@/components/forms/simple-forms";
import { Card, PageHeader } from "@/components/ui";
import { requireVendor } from "@/lib/auth/dal";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

export const metadata: Metadata = { title: "Account" };

export default async function VendorAccountPage() {
  await requireVendor();
  return (
    <>
      <PageHeader
        title="Account"
        description="To change your business details or login email, contact PrintStack."
      />
      <Card className="max-w-xl">
        <h2 className="mb-5 text-base font-bold">Change password</h2>
        <ChangePasswordForm action={vendorChangePassword} />
      </Card>
    </>
  );
}
