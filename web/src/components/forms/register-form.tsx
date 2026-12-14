"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerResend, registerStart, registerVerify } from "@/app/actions/auth";
import { initialState, type ActionState } from "@/lib/action-state";
import { Alert, Field } from "../ui";
import { OtpField, PasswordField, SubmitButton } from "../ui-client";

/** Picks the right Server Action for the button that was pressed. */
async function registerFlow(prev: ActionState, formData: FormData): Promise<ActionState> {
  const intent = formData.get("intent");
  if (intent === "back") return { values: prev.data };
  if (intent === "verify" || intent === "resend") {
    const next = intent === "verify" ? await registerVerify(prev, formData) : await registerResend(prev, formData);
    // Keep the details typed in step 1 so "Change details" can refill the form.
    return next.step === "verify" ? { ...next, data: { ...prev.data, ...next.data } } : next;
  }
  return registerStart(prev, formData);
}

export function RegisterForm() {
  const [state, action] = useActionState(registerFlow, initialState);
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};

  if (state.step === "verify" && state.data) {
    return (
      <form action={action} className="space-y-5">
        <input type="hidden" name="pendingId" value={state.data.pendingId} />
        <input type="hidden" name="email" value={state.data.email} />
        <Alert tone="info">
          We sent a 6-digit code to <strong>{state.data.email}</strong>. It expires in 10 minutes. Check your spam folder
          if you don&apos;t see it.
        </Alert>
        {state.error && <Alert>{state.error}</Alert>}
        {state.success && <Alert tone="success">{state.success}</Alert>}
        <OtpField error={fe.code} />
        <SubmitButton name="intent" value="verify" pendingText="Checking…">
          Verify and create account
        </SubmitButton>
        <div className="flex items-center justify-between text-sm">
          <button type="submit" name="intent" value="back" formNoValidate className="font-medium text-muted hover:text-ink">
            ← Change details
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
      <Field label="Full name" name="fullName" autoComplete="name" defaultValue={v.fullName} error={fe.fullName} required />
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={v.email} error={fe.email} required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Mobile number"
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder="0300-1234567"
          defaultValue={v.phone}
          error={fe.phone}
          required
        />
        <Field
          label="CNIC"
          name="cnic"
          inputMode="numeric"
          placeholder="35202-1234567-1"
          defaultValue={v.cnic}
          error={fe.cnic}
          required
        />
      </div>
      <Field
        label="Business name"
        name="businessName"
        autoComplete="organization"
        defaultValue={v.businessName}
        error={fe.businessName}
        optional
      />
      <PasswordField
        label="Password"
        name="password"
        autoComplete="new-password"
        error={fe.password}
        hint="At least 8 characters, with a letter and a number."
        required
      />
      <PasswordField label="Confirm password" name="confirmPassword" autoComplete="new-password" error={fe.confirmPassword} required />
      <SubmitButton pendingText="Sending code…">Create account</SubmitButton>
      <p className="text-center text-xs text-muted">
        We&apos;ll email you a code to confirm your address. By signing up you agree to our{" "}
        <Link href="/terms" className="underline">
          terms
        </Link>
        .
      </p>
    </form>
  );
}
