import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_NAMES, LOGIN_PATHS, type Portal } from "@/lib/auth/config";

/**
 * Fast first check: if there's no session cookie at all, send the visitor to the
 * right login page. The real check (is the session valid? right role?) happens
 * on the server in src/lib/auth/dal.ts for every page and action.
 */
const PUBLIC_PATHS = ["/admin/login", "/vendor/login", "/vendor/forgot-password"];

function portalFor(pathname: string): Portal | null {
  if (pathname === "/account" || pathname.startsWith("/account/")) return "customer";
  if (pathname === "/vendor" || pathname.startsWith("/vendor/")) return "vendor";
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return "admin";
  return null;
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC_PATHS.includes(pathname)) return NextResponse.next();
  // Form actions check the login themselves and redirect properly. Redirecting them here would
  // crash the page, e.g. when the user logged out in another tab.
  if (request.method === "POST" && request.headers.has("next-action")) return NextResponse.next();

  const portal = portalFor(pathname);
  if (!portal || request.cookies.has(COOKIE_NAMES[portal])) return NextResponse.next();

  const url = new URL(LOGIN_PATHS[portal], request.url);
  if (portal !== "admin") url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/account/:path*", "/vendor/:path*", "/admin/:path*"],
};
