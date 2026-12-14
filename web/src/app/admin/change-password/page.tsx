import type { Metadata } from "next";
import { Suspense } from "react";
import { adminChangePassword } from "@/app/actions/account";
import { AuthShell } from "@/components/auth-shell";
import { ChangePasswordForm } from "@/components/forms/simple-forms";
import { Alert, Spinner } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/dal";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

export const metadata: Metadata = { title: "Set your password", robots: { index: false } };

export default function AdminChangePasswordPage() {
  return (
    <AuthShell aside="admin" badge="Admin" title="Choose your own password">
      <Suspense fallback={<Spinner />}>
        <Content />
      </Suspense>
    </AuthShell>
  );
}

async function Content() {
  const { user } = await requireAdmin({ allowMustChangePassword: true });
  return (
    <div className="space-y-5">
      {user.mustChangePassword && (
        <Alert tone="info">You&apos;re using a temporary password. Enter it as your current password, then choose a new one.</Alert>
      )}
      <ChangePasswordForm action={adminChangePassword} submitLabel="Save new password" />
    </div>
  );
}
