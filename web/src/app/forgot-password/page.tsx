import type { Metadata } from "next";
import { customerResetFinish, customerResetStart } from "@/app/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { ForgotPasswordForm } from "@/components/forms/forgot-password-form";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Reset your password" subtitle="Enter your email and we'll send you a 6-digit code.">
      <ForgotPasswordForm start={customerResetStart} finish={customerResetFinish} loginHref="/login" />
    </AuthShell>
  );
}
