type PgLikeError = { code?: string; constraint_name?: string; cause?: PgLikeError };

/** Returns the constraint name if `e` is a Postgres "duplicate value" error (23505). */
export function uniqueViolation(e: unknown): string | null {
  let err = e as PgLikeError | undefined;
  for (let i = 0; err && i < 3; i++) {
    if (err.code === "23505") return err.constraint_name ?? "unique";
    err = err.cause;
  }
  return null;
}
