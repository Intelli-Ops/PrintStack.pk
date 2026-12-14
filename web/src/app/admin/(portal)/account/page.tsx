import type { Metadata } from "next";
import { adminChangePassword } from "@/app/actions/account";
import { ChangePasswordForm } from "@/components/forms/simple-forms";
import { Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/dal";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

export const metadata: Metadata = { title: "My account" };

export default async function AdminAccountPage() {
  const { user } = await requireAdmin();
  return (
    <>
      <PageHeader title="My account" description={`${user.fullName} · ${user.email}`} />
      <Card className="max-w-xl">
        <h2 className="mb-5 text-base font-bold">Change password</h2>
        <ChangePasswordForm action={adminChangePassword} />
      </Card>
    </>
  );
}
