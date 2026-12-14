"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createAdmin, createVendor, resetAccountPassword, setAccountStatus, updateVendor } from "@/app/actions/admin";
import { initialState } from "@/lib/action-state";
import { Alert, ButtonLink, Field, TextArea } from "../ui";
import { CopyButton, SubmitButton } from "../ui-client";

/** Shows login details once, right after an account is created or reset. */
export function CredentialsCard({ email, tempPassword, note }: { email: string; tempPassword: string; note?: string }) {
  return (
    <div className="rounded-xl bg-brand-50 p-5 ring-1 ring-brand-200">
      <p className="text-sm font-semibold text-brand-900">Login details to share</p>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-muted">Email</dt>
        <dd className="font-medium text-ink">{email}</dd>
        <dt className="self-center text-muted">Temporary password</dt>
        <dd className="flex items-center gap-3">
          <code className="rounded bg-white px-2 py-1 font-mono text-base text-ink ring-1 ring-line">{tempPassword}</code>
          <CopyButton text={`Email: ${email}\nTemporary password: ${tempPassword}`} />
        </dd>
      </dl>
      <p className="mt-3 text-xs text-brand-900/80">
        {note ?? "This password is shown only once. They'll be asked to choose their own password the first time they log in."}
      </p>
    </div>
  );
}

export type VendorFormValues = {
  vendorId?: string;
  businessName: string;
  contactPerson: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  notes: string;
};

export function VendorForm({ vendor }: { vendor?: VendorFormValues }) {
  const editing = !!vendor?.vendorId;
  const [state, action] = useActionState(editing ? updateVendor : createVendor, initialState);
  const fe = state.fieldErrors ?? {};
  const v: Partial<VendorFormValues> = state.values ?? vendor ?? {};

  if (state.step === "created" && state.data) {
    return (
      <div className="space-y-5">
        <Alert tone="success">{state.success}</Alert>
        <CredentialsCard email={state.data.email} tempPassword={state.data.tempPassword} />
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={`/admin/vendors/${state.data.vendorId}`}>Open vendor</ButtonLink>
          <ButtonLink href="/admin/vendors" variant="secondary">
            Back to vendors
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-6" noValidate>
      {editing && <input type="hidden" name="vendorId" value={vendor!.vendorId} />}
      {state.error && <Alert>{state.error}</Alert>}
      {state.success && <Alert tone="success">{state.success}</Alert>}

      <fieldset className="space-y-4">
        <legend className="mb-3 text-sm font-bold text-ink">Business</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Business name" name="businessName" defaultValue={v.businessName} error={fe.businessName} placeholder="Star Packaging" required />
          <Field label="Contact person" name="contactPerson" defaultValue={v.contactPerson} error={fe.contactPerson} required />
          <Field label="Mobile number" name="phone" type="tel" placeholder="0300-1234567" defaultValue={v.phone} error={fe.phone} required />
          <Field label="City" name="city" defaultValue={v.city} error={fe.city} placeholder="Lahore" required />
        </div>
        <TextArea label="Full address" name="address" defaultValue={v.address} error={fe.address} required />
        <TextArea label="Internal notes" name="notes" defaultValue={v.notes} error={fe.notes} optional placeholder="Only admins can see this." />
      </fieldset>

      <fieldset className="space-y-4 border-t border-line pt-6">
        <legend className="mb-3 text-sm font-bold text-ink">Login</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Login email" name="email" type="email" defaultValue={v.email} error={fe.email} required />
          {!editing && (
            <Field
              label="Temporary password"
              name="tempPassword"
              defaultValue={state.values?.tempPassword}
              error={fe.tempPassword}
              optional
              hint="Leave empty to generate one."
              autoComplete="off"
            />
          )}
        </div>
      </fieldset>

      <div className="flex flex-wrap gap-3 border-t border-line pt-6">
        <SubmitButton full={false} pendingText="Saving…">
          {editing ? "Save changes" : "Create vendor"}
        </SubmitButton>
        <Link href="/admin/vendors" className="self-center text-sm font-medium text-muted hover:text-ink">
          Cancel
        </Link>
      </div>
    </form>
  );
}

/** Enable / disable a login and reset its password. */
export function AccountControls({
  userId,
  status,
  canReset,
  label,
}: {
  userId: string;
  status: "active" | "disabled";
  canReset: boolean;
  label: string;
}) {
  const [statusState, statusAction] = useActionState(setAccountStatus, initialState);
  const [resetState, resetAction] = useActionState(resetAccountPassword, initialState);
  const disabling = status === "active";

  return (
    <div className="space-y-4">
      {statusState.error && <Alert>{statusState.error}</Alert>}
      {statusState.success && <Alert tone="success">{statusState.success}</Alert>}
      {resetState.error && <Alert>{resetState.error}</Alert>}
      {resetState.step === "reset" && resetState.data && (
        <CredentialsCard
          email={resetState.data.email}
          tempPassword={resetState.data.tempPassword}
          note="The old password no longer works and all their devices were signed out. Share this temporary password; they'll choose a new one at login."
        />
      )}
      <div className="flex flex-wrap gap-3">
        <form
          action={statusAction}
          onSubmit={(e) => {
            if (disabling && !confirm(`Disable ${label}? They will be signed out and can't log in until you enable them again.`)) {
              e.preventDefault();
            }
          }}
        >
          <input type="hidden" name="userId" value={userId} />
          <input type="hidden" name="status" value={disabling ? "disabled" : "active"} />
          <SubmitButton variant={disabling ? "danger" : "primary"} full={false} pendingText="Saving…">
            {disabling ? "Disable login" : "Enable login"}
          </SubmitButton>
        </form>
        {canReset && (
          <form
            action={resetAction}
            onSubmit={(e) => {
              if (!confirm(`Reset the password for ${label}? Their current password will stop working.`)) e.preventDefault();
            }}
          >
            <input type="hidden" name="userId" value={userId} />
            <SubmitButton variant="secondary" full={false} pendingText="Resetting…">
              Reset password
            </SubmitButton>
          </form>
        )}
      </div>
    </div>
  );
}

export function CreateAdminForm() {
  const [state, action] = useActionState(createAdmin, initialState);
  const fe = state.fieldErrors ?? {};

  if (state.step === "created" && state.data) {
    return (
      <div className="space-y-4">
        <Alert tone="success">{state.success}</Alert>
        <CredentialsCard email={state.data.email} tempPassword={state.data.tempPassword} />
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Full name" name="fullName" defaultValue={state.values?.fullName} error={fe.fullName} required />
        <Field label="Email" name="email" type="email" defaultValue={state.values?.email} error={fe.email} required />
        <Field
          label="Temporary password"
          name="tempPassword"
          defaultValue={state.values?.tempPassword}
          error={fe.tempPassword}
          optional
          hint="Leave empty to generate one."
          autoComplete="off"
        />
      </div>
      <SubmitButton full={false} pendingText="Creating…">
        Add admin
      </SubmitButton>
    </form>
  );
}
