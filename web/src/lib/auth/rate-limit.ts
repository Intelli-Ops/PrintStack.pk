import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";

export type LimitResult = { ok: true } | { ok: false; retryAfterSeconds: number };

function secondsUntil(date: Date): number {
  return Math.max(1, Math.ceil((date.getTime() - Date.now()) / 1000));
}

/**
 * Fixed-window counter: allows `limit` hits per `windowSeconds` for a key.
 * Example: hitLimit(`ip:login:${ip}`, 30, 900)
 */
export async function hitLimit(key: string, limit: number, windowSeconds: number): Promise<LimitResult> {
  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1, windowStart: new Date() })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        // Start a new window when the old one has passed, otherwise count up.
        count: sql`case when ${rateLimits.windowStart} < now() - (${windowSeconds}::int * interval '1 second') then 1 else ${rateLimits.count} + 1 end`,
        windowStart: sql`case when ${rateLimits.windowStart} < now() - (${windowSeconds}::int * interval '1 second') then now() else ${rateLimits.windowStart} end`,
      },
    })
    .returning();
  if (row.count > limit) {
    const resetAt = new Date(row.windowStart.getTime() + windowSeconds * 1000);
    return { ok: false, retryAfterSeconds: secondsUntil(resetAt) };
  }
  return { ok: true };
}

/** Is this key currently locked (e.g. too many wrong codes)? */
export async function getLock(key: string): Promise<LimitResult> {
  const row = await db.query.rateLimits.findFirst({ where: eq(rateLimits.key, key) });
  if (row?.lockedUntil && row.lockedUntil > new Date()) {
    return { ok: false, retryAfterSeconds: secondsUntil(row.lockedUntil) };
  }
  return { ok: true };
}

/**
 * Records a failure. After `maxFailures` the key is locked for `lockMinutes`
 * and the counter starts again from zero.
 */
export async function recordFailure(key: string, maxFailures: number, lockMinutes: number): Promise<LimitResult> {
  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1, windowStart: new Date() })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: { count: sql`${rateLimits.count} + 1` },
    })
    .returning();
  if (row.count >= maxFailures) {
    const lockedUntil = new Date(Date.now() + lockMinutes * 60_000);
    await db.update(rateLimits).set({ count: 0, lockedUntil }).where(eq(rateLimits.key, key));
    return { ok: false, retryAfterSeconds: secondsUntil(lockedUntil) };
  }
  return { ok: true };
}

export async function clearKey(key: string): Promise<void> {
  await db.delete(rateLimits).where(eq(rateLimits.key, key));
}

export function describeWait(seconds: number): string {
  if (seconds < 60) return `${seconds} second${seconds === 1 ? "" : "s"}`;
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}
