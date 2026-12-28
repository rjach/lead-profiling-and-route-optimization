/**
 * Who may do what. Pure: no Next, Prisma or React, so the proxy, server code and tests share it.
 *
 * ADMIN  finds leads, manages reps, makes and changes plans, and sees everything.
 * REP    sees only their own routes and records how each visit went.
 */

export const ROLES = ["ADMIN", "REP"] as const;
export type Role = (typeof ROLES)[number];

/** Screens and routes a rep may open. Everything else in the app is for admins. */
const REP_PATH_PREFIXES = ["/itinerary", "/notifications", "/settings", "/api/live"] as const;

/**
 * The role an account acts with. Accounts made before roles existed have none stored; every one of
 * them had full access, so they stay admins rather than being locked out.
 *
 * @param stored - The role saved on the account, if any
 */
export function resolveRole(stored: string | null | undefined): Role {
  return stored === "REP" ? "REP" : "ADMIN";
}

/**
 * Whether a role may open a path. Used by the proxy to send reps home before a page renders; the
 * pages and actions check again, because the token can be older than a role change.
 *
 * @param pathname - The request path, without query string
 */
export function mayOpenPath(role: Role, pathname: string): boolean {
  if (role === "ADMIN") return true;
  if (pathname === "/") return true;
  return REP_PATH_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** What the people on each side are called in the interface. */
export const ROLE_LABELS: Record<Role, string> = { ADMIN: "Admin", REP: "Field rep" };
