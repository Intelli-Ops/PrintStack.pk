import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { AdminLoginForm } from "@/components/forms/simple-forms";

export const metadata: Metadata = { title: "Admin login", robots: { index: false } };

export default function AdminLoginPage() {
  return (
    <AuthShell aside="admin" badge="Admin" title="Admin login" subtitle="Enter your password, then the code we email you.">
      <AdminLoginForm />
    </AuthShell>
  );
}
