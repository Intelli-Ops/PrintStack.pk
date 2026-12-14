"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { adminLoginResend, adminLoginStart, adminLoginVerify, vendorLogin } from "@/app/actions/auth";
import { initialState, type ActionState } from "@/lib/action-state";
import { Alert, Field } from "../ui";
import { OtpField, PasswordField, SubmitButton } from "../ui-client";
import { RememberMe } from "./customer-login-form";

type ServerAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;

export function VendorLoginForm() {
  const next = useSearchParams().get("next") ?? "";
  const [state, action] = useActionState(vendorLogin, initialState);
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.error && <Alert>{state.error}</Alert>}
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} error={fe.email} required />
      <PasswordField label="Password" name="password" error={fe.password} required />
      <div className="flex items-center justify-between">
        <RememberMe />
        <Link href="/vendor/forgot-password" className="text-sm font-semibold text-brand-700 hover:text-brand-900">
          Forgot password?
        </Link>
      </div>
      <SubmitButton pendingText="Logging in…">Log in</SubmitButton>
    </form>
  );
}

async function adminFlow(prev: ActionState, formData: FormData): Promise<ActionState> {
  switch (formData.get("intent")) {
    case "verify":
      return adminLoginVerify(prev, formData);
    case "resend":
      return adminLoginResend(prev, formData);
    case "back":
      return { values: { email: prev.data?.email ?? "" } };
    default:
      return adminLoginStart(prev, formData);
  }
}

export function AdminLoginForm() {
  const [state, action] = useActionState(adminFlow, initialState);
  const fe = state.fieldErrors ?? {};

  if (state.step === "verify" && state.data) {
    return (
      <form action={action} className="space-y-5">
        <input type="hidden" name="email" value={state.data.email} />
        <input type="hidden" name="challenge" value={state.data.challenge} />
        <Alert tone="info">
          Step 2 of 2: we sent a 6-digit code to <strong>{state.data.email}</strong>.
        </Alert>
        {state.error && <Alert>{state.error}</Alert>}
        {state.success && <Alert tone="success">{state.success}</Alert>}
        <OtpField error={fe.code} />
        <SubmitButton name="intent" value="verify" pendingText="Checking…">
          Confirm and log in
        </SubmitButton>
        <div className="flex items-center justify-between text-sm">
          <button type="submit" name="intent" value="back" formNoValidate className="font-medium text-muted hover:text-ink">
            ← Start again
          </button>
          <button type="submit" name="intent" value="resend" formNoValidate className="font-semibold text-brand-700 hover:text-brand-900">
            Send a new code
          </button>
        </div>
      </form>
    );
  }

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      <Field label="Email" name="email" type="email" autoComplete="username" defaultValue={state.values?.email} error={fe.email} required />
      <PasswordField label="Password" name="password" error={fe.password} required />
      <SubmitButton name="intent" value="start" pendingText="Checking…">
        Continue
      </SubmitButton>
      <p className="text-center text-xs text-muted">Forgot your password? Ask the owner to reset it.</p>
    </form>
  );
}

export function ChangePasswordForm({ action: serverAction, submitLabel = "Change password" }: { action: ServerAction; submitLabel?: string }) {
  const [state, action] = useActionState(serverAction, initialState);
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate key={state.success}>
      {state.error && <Alert>{state.error}</Alert>}
      {state.success && <Alert tone="success">{state.success}</Alert>}
      <PasswordField label="Current password" name="currentPassword" error={fe.currentPassword} required />
      <PasswordField
        label="New password"
        name="password"
        autoComplete="new-password"
        error={fe.password}
        hint="At least 8 characters, with a letter and a number."
        required
      />
      <PasswordField label="Confirm new password" name="confirmPassword" autoComplete="new-password" error={fe.confirmPassword} required />
      <SubmitButton pendingText="Saving…" full={false}>
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
