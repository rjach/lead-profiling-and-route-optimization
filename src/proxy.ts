import { NextResponse, type NextRequest } from "next/server";

import { LOGIN_PATH, PUBLIC_PATHS, readAuthSecret, SESSION_COOKIE } from "@/lib/auth/config";
import { verifySessionToken } from "@/lib/auth/jwt";
import { mayOpenPath } from "@/lib/auth/roles";

/** The signed-out front door. Served at "/" by a rewrite, never linked to directly. */
const LANDING_PATH = "/welcome";

function wantsPage(request: NextRequest): boolean {
  return request.method === "GET" && (request.headers.get("accept") ?? "").includes("text/html");
}

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/**
 * Keeps the app behind sign-in. Only checks the token's signature and expiry, so it stays fast;
 * pages and actions re-check the account itself (see `getSessionUser`). A field rep who opens an
 * admin screen is sent to their own route; their token says their role, and every page and action
 * checks it again against the database.
 *
 * Signed out: "/" shows the landing page, /login and /signup open, a page link redirects to
 * "/login?next=…", and anything else (data routes, server actions, API calls) gets 401.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === LANDING_PATH) return NextResponse.redirect(new URL("/", request.url));
  // Sign-in pages stay reachable even with a token, so a revoked session can sign in again.
  if (isPublic(pathname)) return NextResponse.next();

  const secret = readAuthSecret();
  const claims = secret ? await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value, secret) : null;
  if (claims) {
    if (!claims.role || mayOpenPath(claims.role, pathname)) return NextResponse.next();
    if (wantsPage(request)) return NextResponse.redirect(new URL("/", request.url));
    return NextResponse.json({ error: "Only an admin can open this." }, { status: 403 });
  }

  if (pathname === "/" && request.method === "GET") {
    return NextResponse.rewrite(new URL(`${LANDING_PATH}${search}`, request.url));
  }
  if (wantsPage(request)) {
    const url = new URL(LOGIN_PATH, request.url);
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }
  return NextResponse.json({ error: "Sign in to Rounds to continue." }, { status: 401 });
}

export const config = {
  matcher: [
    // Everything except build output and static files.
    // The service worker must load signed out too, or a phone could never install the app.
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|sw.js|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|xml|webmanifest)$).*)",
  ],
};
