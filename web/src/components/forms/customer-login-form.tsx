"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { customerLogin, loginCodeStart, loginCodeVerify } from "@/app/actions/auth";
import { initialState, type ActionState } from "@/lib/action-state";
import { Alert, cx, Field } from "../ui";
import { OtpField, PasswordField, SubmitButton } from "../ui-client";

export function RememberMe({ defaultChecked }: { defaultChecked?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-sm text-ink">
      <input type="checkbox" name="remember" defaultChecked={defaultChecked} className="size-4 rounded border-line accent-brand-600" />
      Remember me for 30 days
    </label>
  );
}

async function codeFlow(prev: ActionState, formData: FormData): Promise<ActionState> {
  switch (formData.get("intent")) {
    case "verify":
      return loginCodeVerify(prev, formData);
    case "back":
      return { values: { email: prev.data?.email ?? "" } };
    default: // "send" and "resend"
      return loginCodeStart(prev, formData);
  }
}

export function CustomerLoginForm() {
  const next = useSearchParams().get("next") ?? "";
  const [mode, setMode] = useState<"password" | "code">("password");

  return (
    <div>
      <div className="mb-6 grid grid-cols-2 rounded-lg bg-white p-1 ring-1 ring-line" role="tablist">
        {(["password", "code"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={cx(
              "rounded-md py-2 text-sm font-semibold transition-colors",
              mode === m ? "bg-brand-600 text-white" : "text-muted hover:text-ink",
            )}
          >
            {m === "password" ? "Password" : "Email code"}
          </button>
        ))}
      </div>
      {mode === "password" ? <PasswordLogin next={next} /> : <CodeLogin next={next} />}
    </div>
  );
}

function PasswordLogin({ next }: { next: string }) {
  const [state, action] = useActionState(customerLogin, initialState);
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.error && <Alert>{state.error}</Alert>}
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} error={fe.email} required />
      <PasswordField label="Password" name="password" error={fe.password} required />
      <div className="flex items-center justify-between">
        <RememberMe defaultChecked={state.values?.remember === "on"} />
        <Link href="/forgot-password" className="text-sm font-semibold text-brand-700 hover:text-brand-900">
          Forgot password?
        </Link>
      </div>
      <SubmitButton pendingText="Logging in…">Log in</SubmitButton>
    </form>
  );
}

function CodeLogin({ next }: { next: string }) {
  const [state, action] = useActionState(codeFlow, initialState);
  const fe = state.fieldErrors ?? {};

  if (state.step === "verify" && state.data) {
    return (
      <form action={action} className="space-y-5">
        <input type="hidden" name="email" value={state.data.email} />
        <input type="hidden" name="remember" value={state.data.remember} />
        <input type="hidden" name="next" value={state.data.next} />
        <Alert tone="info">
          If <strong>{state.data.email}</strong> has a PrintStack account, we&apos;ve emailed it a 6-digit login code.
        </Alert>
        {state.error && <Alert>{state.error}</Alert>}
        <OtpField error={fe.code} />
        <SubmitButton name="intent" value="verify" pendingText="Checking…">
          Log in
        </SubmitButton>
        <div className="flex items-center justify-between text-sm">
          <button type="submit" name="intent" value="back" formNoValidate className="font-medium text-muted hover:text-ink">
            ← Use a different email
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
      <input type="hidden" name="next" value={next} />
      {state.error && <Alert>{state.error}</Alert>}
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} error={fe.email} required />
      <RememberMe />
      <SubmitButton name="intent" value="send" pendingText="Sending code…">
        Email me a login code
      </SubmitButton>
    </form>
  );
}
