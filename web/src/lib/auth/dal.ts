import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { User } from "@/db/schema";
import { LOGIN_PATHS, type Portal } from "./config";
import { readSession, type SessionUser } from "./session";

/**
 * Data Access Layer: every page and Server Action that needs a logged-in user
 * goes through these helpers, so permission checks always happen on the server.
 * `cache` makes repeated calls within one request hit the database only once.
 */
export const getSession = cache(async (portal: Portal): Promise<SessionUser | null> => readSession(portal));

type RequireOptions = { allowMustChangePassword?: boolean };

async function requirePortal(portal: Portal, opts: RequireOptions = {}): Promise<SessionUser> {
  const s = await getSession(portal);
  if (!s) redirect(LOGIN_PATHS[portal]);
  if (s.user.mustChangePassword && !opts.allowMustChangePassword) {
    redirect(portal === "customer" ? "/account" : `/${portal}/change-password`);
  }
  return s;
}

export const requireCustomer = (opts?: RequireOptions) => requirePortal("customer", opts);
export const requireVendor = (opts?: RequireOptions) => requirePortal("vendor", opts);
export const requireAdmin = (opts?: RequireOptions) => requirePortal("admin", opts);

export async function requireOwner(): Promise<SessionUser> {
  const s = await requireAdmin();
  if (!s.user.isOwner) redirect("/admin");
  return s;
}

/** The few fields that are safe to send to the browser. */
export type PublicUser = Pick<User, "id" | "fullName" | "email" | "role" | "isOwner">;
export function toPublicUser(u: User): PublicUser {
  return { id: u.id, fullName: u.fullName, email: u.email, role: u.role, isOwner: u.isOwner };
}
