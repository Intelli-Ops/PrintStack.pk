"use client";

import Link from "next/link";
import { useActionState } from "react";
import { initialState, type ActionState } from "@/lib/action-state";
import { Alert, ButtonLink, Field } from "../ui";
import { OtpField, PasswordField, SubmitButton } from "../ui-client";

type ServerAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;

export function ForgotPasswordForm({
  start,
  finish,
  loginHref,
}: {
  start: ServerAction;
  finish: ServerAction;
  loginHref: string;
}) {
  const [state, action] = useActionState(async (prev: ActionState, formData: FormData) => {
    const intent = formData.get("intent");
    if (intent === "finish") return finish(prev, formData);
    if (intent === "back") return { values: { email: prev.data?.email ?? "" } };
    return start(prev, formData); // "send" and "resend"
  }, initialState);
  const fe = state.fieldErrors ?? {};

  if (state.step === "done") {
    return (
      <div className="space-y-5">
        <Alert tone="success">{state.success}</Alert>
        <ButtonLink href={loginHref} full>
          Go to login
        </ButtonLink>
      </div>
    );
  }

  if (state.step === "verify" && state.data) {
    return (
      <form action={action} className="space-y-4">
        <input type="hidden" name="email" value={state.data.email} />
        <Alert tone="info">
          If <strong>{state.data.email}</strong> has an account, we&apos;ve emailed it a 6-digit reset code. It expires in
          10 minutes.
        </Alert>
        {state.error && <Alert>{state.error}</Alert>}
        <OtpField error={fe.code} />
        <PasswordField
          label="New password"
          name="password"
          autoComplete="new-password"
          error={fe.password}
          hint="At least 8 characters, with a letter and a number."
          required
        />
        <PasswordField label="Confirm new password" name="confirmPassword" autoComplete="new-password" error={fe.confirmPassword} required />
        <SubmitButton name="intent" value="finish" pendingText="Saving…">
          Change password
        </SubmitButton>
        <div className="flex items-center justify-between text-sm">
          <button type="submit" name="intent" value="back" formNoValidate className="font-medium text-muted hover:text-ink">
            ← Different email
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
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} error={fe.email} required />
      <SubmitButton name="intent" value="send" pendingText="Sending code…">
        Email me a reset code
      </SubmitButton>
      <p className="text-center text-sm text-muted">
        Remembered it?{" "}
        <Link href={loginHref} className="font-semibold text-brand-700">
          Log in
        </Link>
      </p>
    </form>
  );
}
