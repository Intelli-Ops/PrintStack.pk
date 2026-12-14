import type { Metadata } from "next";
import { AccountControls, CreateAdminForm } from "@/components/forms/admin-forms";
import { Badge, Card, PageHeader } from "@/components/ui";
import { formatDate, listAdmins } from "@/lib/admin-queries";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

export const metadata: Metadata = { title: "Admins" };

export default async function AdminsPage() {
  const admins = await listAdmins(); // owner only: redirects other admins

  return (
    <>
      <PageHeader title="Admins" description="Only you, the owner, can add, disable or reset admin accounts." />
      <Card className="mb-6">
        <h2 className="mb-4 text-base font-bold">Add an admin</h2>
        <CreateAdminForm />
      </Card>
      <div className="space-y-4">
        {admins.map((a) => (
          <Card key={a.id} className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-semibold text-ink">
                  {a.fullName} {a.isOwner && <Badge tone="brand">Owner</Badge>}
                </p>
                <p className="text-sm text-muted">{a.email}</p>
                <p className="mt-1 text-xs text-muted">
                  Last login: {formatDate(a.lastLoginAt)}
                  {a.mustChangePassword ? " · waiting for first login" : ""}
                </p>
              </div>
              {a.status === "active" ? <Badge tone="good">Active</Badge> : <Badge tone="bad">Disabled</Badge>}
            </div>
            {!a.isOwner && (
              <div className="mt-4 border-t border-line pt-4">
                <AccountControls userId={a.id} status={a.status} canReset label={a.fullName} />
              </div>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
