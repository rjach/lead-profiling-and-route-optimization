/**
 * Sign-in settings, read from the environment on every call so a changed `.env` applies after a
 * restart without a rebuild.
 *
 * AUTH_SECRET            Required. Signs session tokens. At least 32 random characters,
 *                        e.g. the output of `openssl rand -base64 48`.
 *
 * Sign-up is open. Every new account is the admin of a new, empty team: nobody sees another team's
 * leads, reps or plans. Field reps never sign up; their admin gives them a login from the Reps screen.
 */

import type { Role } from "./roles";

const IS_PRODUCTION = process.env.NODE_ENV === "production";

/**
 * `__Host-` makes the browser refuse the cookie unless it is Secure, host-only and path "/", so a
 * subdomain or plain-HTTP page can never plant or read it. Browsers refuse Secure on http://localhost
 * in some setups, so development uses a plain name.
 */
export const SESSION_COOKIE = IS_PRODUCTION ? "__Host-rounds_session" : "rounds_session";
/** A week. Short enough that a lost phone stops working soon; long enough for a working week. */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
export const SESSION_ISSUER = "rounds";
export const SESSION_AUDIENCE = "rounds:web";

export const LOGIN_PATH = "/login";
export const SIGNUP_PATH = "/signup";
/** Pages a signed-out visitor may open. "/" is served the landing page by the proxy. */
export const PUBLIC_PATHS = [LOGIN_PATH, SIGNUP_PATH] as const;

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

const MIN_SECRET_LENGTH = 32;

/**
 * What a session token says about the signed-in person. `role` lets the proxy send a rep home
 * without a database read; tokens made before roles existed carry none.
 */
export type SessionClaims = { userId: string; email: string; name: string; sessionVersion: number; role?: Role };

/** The signed-in person, as screens see them, read fresh from the database on every request. */
export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  /** The sales rep a REP account belongs to. Null for admins, and for a rep not linked yet. */
  repId: string | null;
  /**
   * The team whose data this person sees. Always set for an admin. Null only for a rep login whose
   * rep was removed, which then sees nothing.
   */
  workspaceId: string | null;
};

/** A signed-in person who belongs to a team: every admin, and every rep whose rep still exists. */
export type TeamUser = SessionUser & { workspaceId: string };

/** @returns Whether the person can see team data */
export function hasTeam(user: SessionUser): user is TeamUser {
  return user.workspaceId !== null;
}

/**
 * @returns The token signing key, or null when AUTH_SECRET is missing or too short to be safe
 */
export function readAuthSecret(): Uint8Array | null {
  const secret = process.env.AUTH_SECRET?.trim() ?? "";
  return secret.length >= MIN_SECRET_LENGTH ? new TextEncoder().encode(secret) : null;
}

/** Cookie attributes for the session. `httpOnly` keeps it away from page scripts. */
export function sessionCookieOptions(maxAge = SESSION_MAX_AGE_SECONDS) {
  return { httpOnly: true, secure: IS_PRODUCTION, sameSite: "lax" as const, path: "/", maxAge };
}

/**
 * Keeps a post-sign-in destination on this site.
 *
 * @param next - A path from the query string or a form, possibly hostile
 * @returns The path when it is a same-site app path, otherwise "/"
 */
export function safeNextPath(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  if (/[\u0000-\u001f]/.test(next)) return "/";
  if (next.startsWith("/api/") || next.startsWith("/welcome") || PUBLIC_PATHS.some((path) => next.startsWith(path))) {
    return "/";
  }
  return next;
}
