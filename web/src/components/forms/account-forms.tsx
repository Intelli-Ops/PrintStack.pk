"use client";

import { useActionState } from "react";
import { changeEmailStart, changeEmailVerify, customerSignOutOthers, updateProfile } from "@/app/actions/account";
import { initialState, type ActionState } from "@/lib/action-state";
import { formatPkPhone } from "@/lib/validation";
import { Alert, Field } from "../ui";
import { OtpField, PasswordField, SubmitButton } from "../ui-client";

export function ProfileForm({
  fullName,
  businessName,
  phone,
  cnic,
  email,
}: {
  fullName: string;
  businessName: string;
  phone: string;
  cnic: string;
  email: string;
}) {
  const [state, action] = useActionState(updateProfile, initialState);
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? { fullName, businessName, phone: formatPkPhone(phone) };
  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      {state.success && <Alert tone="success">{state.success}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" name="fullName" defaultValue={v.fullName} error={fe.fullName} required />
        <Field label="Business name" name="businessName" defaultValue={v.businessName} error={fe.businessName} optional />
        <Field label="Mobile number" name="phone" type="tel" defaultValue={v.phone} error={fe.phone} required />
      </div>
      <dl className="grid gap-4 rounded-lg bg-canvas p-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted">Login email</dt>
          <dd className="mt-0.5 font-medium text-ink">{email}</dd>
        </div>
        <div>
          <dt className="text-muted">CNIC</dt>
          <dd className="mt-0.5 font-medium text-ink">{cnic}</dd>
          <dd className="mt-0.5 text-xs text-muted">Contact PrintStack to correct your CNIC.</dd>
        </div>
      </dl>
      <SubmitButton full={false} pendingText="Saving…">
        Save profile
      </SubmitButton>
    </form>
  );
}

async function emailFlow(prev: ActionState, formData: FormData): Promise<ActionState> {
  const intent = formData.get("intent");
  if (intent === "verify") return changeEmailVerify(prev, formData);
  if (intent === "cancel") return initialState;
  return changeEmailStart(prev, formData);
}

export function ChangeEmailForm() {
  const [state, action] = useActionState(emailFlow, initialState);
  const fe = state.fieldErrors ?? {};

  if (state.step === "verify" && state.data) {
    return (
      <form action={action} className="space-y-4">
        <input type="hidden" name="newEmail" value={state.data.newEmail} />
        <Alert tone="info">
          We sent a 6-digit code to <strong>{state.data.newEmail}</strong>. Enter it to confirm the new address.
        </Alert>
        {state.error && <Alert>{state.error}</Alert>}
        <OtpField error={fe.code} />
        <div className="flex gap-3">
          <SubmitButton name="intent" value="verify" full={false} pendingText="Checking…">
            Confirm new email
          </SubmitButton>
          <SubmitButton name="intent" value="cancel" variant="secondary" full={false} formNoValidate>
            Cancel
          </SubmitButton>
        </div>
      </form>
    );
  }

  return (
    <form action={action} className="space-y-4" noValidate key={state.success}>
      {state.error && <Alert>{state.error}</Alert>}
      {state.success && <Alert tone="success">{state.success}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="New email" name="newEmail" type="email" defaultValue={state.values?.newEmail} error={fe.newEmail} required />
        <PasswordField id="f-emailChangePassword" label="Current password" name="password" error={fe.password} required />
      </div>
      <SubmitButton name="intent" value="start" full={false} variant="secondary" pendingText="Sending code…">
        Send code to new email
      </SubmitButton>
    </form>
  );
}

export function SignOutOthersForm() {
  const [state, action] = useActionState(customerSignOutOthers, initialState);
  return (
    <form action={action} className="space-y-3">
      {state.success && <Alert tone="success">{state.success}</Alert>}
      <SubmitButton variant="secondary" full={false} pendingText="Signing out…">
        Sign out of all other devices
      </SubmitButton>
    </form>
  );
}
