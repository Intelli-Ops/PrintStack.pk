import type { Metadata } from "next";
import { vendorResetFinish, vendorResetStart } from "@/app/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { ForgotPasswordForm } from "@/components/forms/forgot-password-form";

export const metadata: Metadata = { title: "Vendor password reset" };

export default function VendorForgotPasswordPage() {
  return (
    <AuthShell aside="vendor" badge="Vendor portal" title="Reset your password" subtitle="Enter your login email and we'll send you a 6-digit code.">
      <ForgotPasswordForm start={vendorResetStart} finish={vendorResetFinish} loginHref="/vendor/login" />
    </AuthShell>
  );
}
