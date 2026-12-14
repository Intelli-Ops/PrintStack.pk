"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass, cx, inputClass } from "./ui";

/** Submit button that shows a spinner while its form's action runs. */
export function SubmitButton({
  children,
  pendingText,
  variant = "primary",
  full = true,
  className,
  ...props
}: ComponentProps<"button"> & {
  pendingText?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  full?: boolean;
}) {
  const { pending, data } = useFormStatus();
  // When a form has several submit buttons, only spin the one that was clicked.
  const isThis = pending && (!props.name || data?.get(props.name) === props.value);
  return (
    <button type="submit" disabled={pending} className={cx(buttonClass(variant, full), className)} {...props}>
      {isThis && <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {isThis && pendingText ? pendingText : children}
    </button>
  );
}

export function PasswordField({
  label,
  name,
  error,
  hint,
  autoComplete = "current-password",
  id: idProp,
  ...props
}: ComponentProps<"input"> & { label: string; name: string; error?: string; hint?: ReactNode }) {
  const [show, setShow] = useState(false);
  const id = idProp ?? `f-${name}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          aria-invalid={!!error}
          className={cx(inputClass(error), "pr-16")}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute inset-y-0 right-0 px-3 text-xs font-semibold text-brand-700 hover:text-brand-900"
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? "Hide" : "Show"}
        </button>
      </div>
      {error ? <p className="mt-1.5 text-xs text-red-700">{error}</p> : hint ? <p className="mt-1.5 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

/** 6-digit code box. Phones offer the code from the email/SMS automatically. */
export function OtpField({ error, label = "6-digit code" }: { error?: string; label?: string }) {
  return (
    <div>
      <label htmlFor="f-code" className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id="f-code"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        required
        autoFocus
        placeholder="••••••"
        aria-invalid={!!error}
        className={cx(inputClass(error), "text-center font-mono text-2xl tracking-[0.5em] placeholder:tracking-[0.5em]")}
      />
      {error && <p className="mt-1.5 text-xs text-red-700">{error}</p>}
    </div>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={buttonClass("secondary")}
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
