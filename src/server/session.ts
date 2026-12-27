import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { hasTeam, readAuthSecret, SESSION_COOKIE, sessionCookieOptions, type SessionUser, type TeamUser } from "@/lib/auth/config";
import { signSessionToken, verifySessionToken } from "@/lib/auth/jwt";

import { findUserById, type UserRecord } from "./data/users";
import { ensureUserWorkspace } from "./data/workspaces";

/**
 * The signed-in person, checked against the database: a deleted account or a raised session
 * version ends the session even while the token itself is still valid. Cached per request.
 * Reads a cookie, so call it behind a Suspense boundary.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const secret = readAuthSecret();
  if (!secret) return null;
  const claims = await verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value, secret);
  if (!claims) return null;
  const user = await findUserById(claims.userId).catch((error: unknown) => {
    console.error("Could not load the signed-in user:", error);
    return null;
  });
  if (!user || user.sessionVersion !== claims.sessionVersion) return null;
  const isRep = user.role === "REP";
  // An admin from before teams existed gets an empty team of their own on the first request.
  const workspaceId = isRep ? user.workspaceId : (user.workspaceId ?? (await ensureUserWorkspace(user.id, user.name)));
  return { id: user.id, email: user.email, name: user.name, role: user.role, repId: isRep ? user.repId : null, workspaceId };
});

/**
 * Guard for server actions and route handlers. The proxy already blocks requests without a token;
 * this also catches revoked sessions, and keeps each entry point safe if a matcher ever changes.
 *
 * @throws Error when nobody is signed in
 */
export async function requireSessionUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new Error("Not signed in: sign in to Rounds and try again.");
  return user;
}

/**
 * Guard for admin-only server actions and route handlers.
 *
 * @throws Error when nobody is signed in or the person is not an admin
 */
export async function requireAdmin(): Promise<TeamUser> {
  const user = await requireSessionUser();
  if (user.role !== "ADMIN" || !hasTeam(user)) throw new Error("Not allowed: only an admin can do this.");
  return user;
}

/**
 * Guard for admin screens, called inside their Suspense boundary. A rep who follows an old link is
 * sent to their own route instead of seeing an error. The proxy normally catches this first.
 */
export async function requireAdminPage(): Promise<TeamUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login?expired=1");
  if (user.role !== "ADMIN" || !hasTeam(user)) redirect("/");
  return user;
}

/**
 * The team of the person calling a route handler, or the response to send when there is none.
 *
 * @param adminOnly - Refuse reps too
 */
export async function teamOrDeny(adminOnly = false): Promise<{ user: TeamUser } | { denied: Response }> {
  const user = await getSessionUser();
  if (!user) return { denied: Response.json({ error: "Sign in to Rounds to continue." }, { status: 401 }) };
  if (adminOnly && user.role !== "ADMIN") return { denied: Response.json({ error: "Only an admin can open this." }, { status: 403 }) };
  if (!hasTeam(user)) return { denied: Response.json({ error: "Your login is not linked to a team yet." }, { status: 403 }) };
  return { user };
}

/** Signs the person in on this browser. Call from a server action or route handler only. */
export async function startSession(user: UserRecord): Promise<void> {
  const secret = readAuthSecret();
  if (!secret) throw new Error("Cannot sign in: AUTH_SECRET is missing or shorter than 32 characters.");
  const token = await signSessionToken(
    { userId: user.id, email: user.email, name: user.name, sessionVersion: user.sessionVersion, role: user.role },
    secret,
  );
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions());
}

/** Signs the person out on this browser. */
export async function endSession(): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, "", sessionCookieOptions(0));
}
