import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { customerChangePassword } from "@/app/actions/account";
import { customerLogout } from "@/app/actions/auth";
import { ChangeEmailForm, ProfileForm, SignOutOthersForm } from "@/components/forms/account-forms";
import { ChangePasswordForm } from "@/components/forms/simple-forms";
import { SiteHeader } from "@/components/site-header";
import { Button, Card, PageHeader, Spinner } from "@/components/ui";
import { requireCustomer } from "@/lib/auth/dal";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

export const metadata: Metadata = { title: "My account" };

export default function AccountPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <Suspense fallback={<Spinner />}>
          <AccountContent />
        </Suspense>
      </main>
    </>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card>
      <h2 className="text-base font-bold text-ink">{title}</h2>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      <div className="mt-5">{children}</div>
    </Card>
  );
}

async function AccountContent() {
  const { user } = await requireCustomer();
  return (
    <>
      <PageHeader
        title={`Hi, ${user.fullName.split(" ")[0]}`}
        description="Manage your profile, login email and password."
        actions={
          <form action={customerLogout}>
            <Button variant="secondary">Log out</Button>
          </form>
        }
      />
      <div className="space-y-6">
        <Section title="Profile">
          <ProfileForm
            fullName={user.fullName}
            businessName={user.businessName ?? ""}
            phone={user.phone ?? ""}
            cnic={user.cnic ?? ""}
            email={user.email}
          />
        </Section>
        <Section title="Login email" description="We'll send a code to the new address to make sure it's yours.">
          <ChangeEmailForm />
        </Section>
        <Section title="Password" description="Changing your password signs you out on your other devices.">
          <ChangePasswordForm action={customerChangePassword} />
        </Section>
        <Section title="Security" description="Lost a phone or used a shared computer? Sign out everywhere else.">
          <SignOutOthersForm />
        </Section>
      </div>
    </>
  );
}
