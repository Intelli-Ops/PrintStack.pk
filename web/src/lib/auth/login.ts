import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { users, type User } from "@/db/schema";
import { AUTH, type Portal } from "./config";
import { burnPasswordCheck, verifyPassword } from "./crypto";
import { describeWait, hitLimit } from "./rate-limit";
import { requestInfo } from "./session";

export type PasswordCheck = { ok: true; user: User } | { ok: false; error: string };

const GENERIC = "Incorrect email or password.";

/** Per-IP limit shared by all login / sign-up / reset forms. */
export async function ipLimit(action: string, limit: number, windowSeconds: number): Promise<string | null> {
  const { ip } = await requestInfo();
  if (!ip) return null;
  const r = await hitLimit(`ip:${action}:${ip}`, limit, windowSeconds);
  return r.ok ? null : `Too many attempts from this network. Try again in ${describeWait(r.retryAfterSeconds)}.`;
}

/**
 * Checks email + password for a portal (M1.4):
 * 5 wrong passwords lock the account for 15 minutes.
 * The error never reveals whether the email exists.
 */
export async function checkPassword(portal: Portal, email: string, password: string): Promise<PasswordCheck> {
  const limited = await ipLimit("login", AUTH.login.maxAttemptsPerIpPer15Min, 15 * 60);
  if (limited) return { ok: false, error: limited };

  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user || user.role !== portal) {
    await burnPasswordCheck(password);
    return { ok: false, error: GENERIC };
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    const seconds = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 1000);
    return { ok: false, error: `Too many failed attempts. This account is locked for ${describeWait(seconds)}.` };
  }

  if (!(await verifyPassword(password, user.passwordHash))) {
    const [updated] = await db
      .update(users)
      .set({ failedLoginCount: sql`${users.failedLoginCount} + 1` })
      .where(eq(users.id, user.id))
      .returning({ count: users.failedLoginCount });
    if (updated.count >= AUTH.login.maxFailedAttempts) {
      await db
        .update(users)
        .set({ failedLoginCount: 0, lockedUntil: new Date(Date.now() + AUTH.login.lockMinutes * 60_000) })
        .where(eq(users.id, user.id));
      return { ok: false, error: `Too many failed attempts. This account is locked for ${AUTH.login.lockMinutes} minutes.` };
    }
    return { ok: false, error: GENERIC };
  }

  if (user.status !== "active") {
    return { ok: false, error: "This account has been disabled. Please contact PrintStack." };
  }

  if (user.failedLoginCount !== 0 || user.lockedUntil) {
    await db.update(users).set({ failedLoginCount: 0, lockedUntil: null }).where(eq(users.id, user.id));
  }
  return { ok: true, user };
}
