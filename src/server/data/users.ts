import { db } from "@/lib/db";

/** The user fields auth needs. The hash never leaves the server modules that ask for it. */
export type UserRecord = { id: string; email: string; name: string; passwordHash: string; sessionVersion: number };

const AUTH_FIELDS = { id: true, email: true, name: true, passwordHash: true, sessionVersion: true } as const;

/** @param email - Trimmed and lower-cased */
export function findUserByEmail(email: string): Promise<UserRecord | null> {
  return db.user.findUnique({ where: { email }, select: AUTH_FIELDS });
}

export function findUserById(id: string): Promise<UserRecord | null> {
  // Mongo ids are 24 hex characters; anything else cannot match and would make Prisma throw.
  if (!/^[a-f0-9]{24}$/i.test(id)) return Promise.resolve(null);
  return db.user.findUnique({ where: { id }, select: AUTH_FIELDS });
}

export async function hasAnyUser(): Promise<boolean> {
  return (await db.user.count({ take: 1 })) > 0;
}

export function createUser(input: { email: string; name: string; passwordHash: string }): Promise<UserRecord> {
  return db.user.create({ data: input, select: AUTH_FIELDS });
}

/** Stamps the sign-in time and, when the cost has been raised, stores a stronger hash. */
export async function recordSignIn(id: string, newHash: string | null): Promise<void> {
  await db.user.update({
    where: { id },
    data: { lastSignInAt: new Date(), ...(newHash ? { passwordHash: newHash } : {}) },
  });
}
