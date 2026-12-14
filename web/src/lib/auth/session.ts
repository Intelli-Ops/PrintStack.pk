import "server-only";
import { and, eq, ne } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { db } from "@/db";
import { sessions, users, type User } from "@/db/schema";
import { AUTH, COOKIE_NAMES, type Portal } from "./config";
import { newSessionToken, sha256 } from "./crypto";

export async function requestInfo(): Promise<{ ip: string | null; userAgent: string | null }> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
  return { ip, userAgent: h.get("user-agent")?.slice(0, 300) ?? null };
}

const PORTAL_ROLE: Record<Portal, User["role"]> = { customer: "customer", vendor: "vendor", admin: "admin" };

/**
 * Logs a user in: stores a new session and sets the cookie.
 * Only call this from a Server Action or Route Handler (cookies can't be set while rendering).
 */
export async function createSession(userId: string, portal: Portal, rememberMe: boolean): Promise<void> {
  const token = newSessionToken();
  const now = Date.now();
  const remember = portal !== "admin" && rememberMe;
  const expiresAt = new Date(now + AUTH.session.rememberMeDays * 24 * 3600_000);
  const { ip, userAgent } = await requestInfo();

  await db.insert(sessions).values({ id: sha256(token), userId, rememberMe: remember, expiresAt, ip, userAgent });
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, userId));

  (await cookies()).set(COOKIE_NAMES[portal], token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    // Without maxAge the cookie is deleted when the browser closes.
    ...(remember ? { maxAge: AUTH.session.rememberMeDays * 24 * 3600 } : {}),
  });
}

export type SessionUser = { user: User; sessionId: string };

/** Reads and checks the session for a portal. Returns null when not logged in. */
export async function readSession(portal: Portal): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE_NAMES[portal])?.value;
  if (!token) return null;
  const sessionId = sha256(token);

  const rows = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.id, sessionId))
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  const { session, user } = row;
  const now = Date.now();
  const inactiveTooLong =
    !session.rememberMe && session.lastSeenAt.getTime() + AUTH.session.inactivityHours * 3600_000 < now;

  if (session.expiresAt.getTime() < now || inactiveTooLong || user.status !== "active" || user.role !== PORTAL_ROLE[portal]) {
    await db.delete(sessions).where(eq(sessions.id, sessionId));
    return null;
  }

  if (session.lastSeenAt.getTime() + AUTH.session.touchEveryMinutes * 60_000 < now) {
    await db.update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.id, sessionId));
  }
  return { user, sessionId };
}

/** Logs out this browser. */
export async function destroyCurrentSession(portal: Portal): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE_NAMES[portal])?.value;
  if (token) await db.delete(sessions).where(eq(sessions.id, sha256(token)));
  store.delete(COOKIE_NAMES[portal]);
}

/** Signs a user out everywhere, optionally keeping one session (the current device). */
export async function revokeSessions(userId: string, keepSessionId?: string): Promise<void> {
  await db
    .delete(sessions)
    .where(keepSessionId ? and(eq(sessions.userId, userId), ne(sessions.id, keepSessionId)) : eq(sessions.userId, userId));
}
