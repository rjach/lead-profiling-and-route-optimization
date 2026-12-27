import { cache } from "react";
import { cookies } from "next/headers";

import { readAuthSecret, SESSION_COOKIE, sessionCookieOptions, type SessionUser } from "@/lib/auth/config";
import { signSessionToken, verifySessionToken } from "@/lib/auth/jwt";

import { findUserById, type UserRecord } from "./data/users";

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
  return { id: user.id, email: user.email, name: user.name };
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

/** Signs the person in on this browser. Call from a server action or route handler only. */
export async function startSession(user: UserRecord): Promise<void> {
  const secret = readAuthSecret();
  if (!secret) throw new Error("Cannot sign in: AUTH_SECRET is missing or shorter than 32 characters.");
  const token = await signSessionToken(
    { userId: user.id, email: user.email, name: user.name, sessionVersion: user.sessionVersion },
    secret,
  );
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions());
}

/** Signs the person out on this browser. */
export async function endSession(): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, "", sessionCookieOptions(0));
}
