import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { VendorLoginForm } from "@/components/forms/simple-forms";
import { Spinner } from "@/components/ui";

export const metadata: Metadata = { title: "Vendor login" };

export default function VendorLoginPage() {
  return (
    <AuthShell
      aside="vendor"
      badge="Vendor portal"
      title="Log in to your partner account"
      subtitle="Use the email and password PrintStack gave you."
      footer="Don't have an account? PrintStack creates vendor accounts. Contact us to become a partner."
    >
      <Suspense fallback={<Spinner />}>
        <VendorLoginForm />
      </Suspense>
    </AuthShell>
  );
}
