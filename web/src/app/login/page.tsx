import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { CustomerLoginForm } from "@/components/forms/customer-login-form";
import { Spinner } from "@/components/ui";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in with your password, or get a one-time code by email."
      footer={
        <>
          New to PrintStack?{" "}
          <Link href="/register" className="font-semibold text-brand-700 hover:text-brand-900">
            Create an account
          </Link>
        </>
      }
    >
      {/* The form reads ?next= from the URL, so it renders at request time. */}
      <Suspense fallback={<Spinner />}>
        <CustomerLoginForm />
      </Suspense>
    </AuthShell>
  );
}
