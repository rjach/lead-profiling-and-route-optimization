/**
 * Sign-in settings, read from the environment on every call so a changed `.env` applies after a
 * restart without a rebuild.
 *
 * AUTH_SECRET            Required. Signs session tokens. At least 32 random characters,
 *                        e.g. the output of `openssl rand -base64 48`.
 * AUTH_ALLOWED_EMAILS    Optional. Comma-separated addresses that may create an account.
 * AUTH_ALLOWED_DOMAINS   Optional. Comma-separated email domains that may create an account.
 *
 * With no allow list, only the very first account can be created (the owner); sign-up is closed
 * after that, so a public deployment never lets strangers in.
 */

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

/** What a session token says about the signed-in person. */
export type SessionClaims = { userId: string; email: string; name: string; sessionVersion: number };

/** The signed-in person, as screens see them. */
export type SessionUser = { id: string; email: string; name: string };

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

function readList(name: string): string[] {
  return (process.env[name] ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Whether an email may create an account.
 *
 * @param email - Already trimmed and lower-cased
 * @param isFirstAccount - True while no account exists yet
 */
export function mayRegister(email: string, isFirstAccount: boolean): boolean {
  const emails = readList("AUTH_ALLOWED_EMAILS");
  const domains = readList("AUTH_ALLOWED_DOMAINS");
  if (emails.length === 0 && domains.length === 0) return isFirstAccount;
  const domain = email.slice(email.lastIndexOf("@") + 1);
  return emails.includes(email) || domains.includes(domain);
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
