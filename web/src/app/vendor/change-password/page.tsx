import type { Metadata } from "next";
import { Suspense } from "react";
import { vendorChangePassword } from "@/app/actions/account";
import { AuthShell } from "@/components/auth-shell";
import { ChangePasswordForm } from "@/components/forms/simple-forms";
import { Alert, Spinner } from "@/components/ui";
import { requireVendor } from "@/lib/auth/dal";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

export const metadata: Metadata = { title: "Set your password" };

export default function VendorChangePasswordPage() {
  return (
    <AuthShell aside="vendor" badge="Vendor portal" title="Choose your own password">
      <Suspense fallback={<Spinner />}>
        <Content />
      </Suspense>
    </AuthShell>
  );
}

async function Content() {
  const { user } = await requireVendor({ allowMustChangePassword: true });
  return (
    <div className="space-y-5">
      {user.mustChangePassword && (
        <Alert tone="info">
          You logged in with a temporary password. Enter it as your current password, then choose a new one only you know.
        </Alert>
      )}
      <ChangePasswordForm action={vendorChangePassword} submitLabel="Save new password" />
    </div>
  );
}
