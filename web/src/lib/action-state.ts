import type { FieldErrors } from "./validation";

/** What every form Server Action returns to its form. */
export type ActionState = {
  /** Message shown at the top of the form. */
  error?: string;
  success?: string;
  /** Per-field messages, keyed by input name. */
  fieldErrors?: FieldErrors;
  /** Values to put back into the form after an error. Never include passwords. */
  values?: Record<string, string>;
  /** Multi-step forms: which step to show next, plus data it needs (e.g. email). */
  step?: string;
  data?: Record<string, string>;
};

export const initialState: ActionState = {};

/** Copies form values back, without passwords or codes. */
export function keepValues(raw: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (/password|code|^\$ACTION/i.test(k)) continue;
    out[k] = v;
  }
  return out;
}

/** Only allow redirects to our own pages (blocks "?next=https://evil.com"). */
export function safeNext(next: string | undefined, fallback: string, prefix = "/"): string {
  if (!next || !next.startsWith(prefix) || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}
