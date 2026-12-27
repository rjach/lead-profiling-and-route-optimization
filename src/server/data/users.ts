import { db } from "@/lib/db";
import { resolveRole, type Role } from "@/lib/auth/roles";

import { isObjectId } from "../dates";

/** The user fields auth needs. The hash never leaves the server modules that ask for it. */
export type UserRecord = {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  sessionVersion: number;
  role: Role;
  repId: string | null;
  workspaceId: string | null;
};

const AUTH_FIELDS = {
  id: true,
  email: true,
  name: true,
  passwordHash: true,
  sessionVersion: true,
  role: true,
  repId: true,
  workspaceId: true,
} as const;

type StoredUser = Omit<UserRecord, "role"> & { role: string | null };

function toRecord(user: StoredUser | null): UserRecord | null {
  return user ? { ...user, role: resolveRole(user.role) } : null;
}

/** @param email - Trimmed and lower-cased */
export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  return toRecord(await db.user.findUnique({ where: { email }, select: AUTH_FIELDS }));
}

export async function findUserById(id: string): Promise<UserRecord | null> {
  // Mongo ids are 24 hex characters; anything else cannot match and would make Prisma throw.
  if (!isObjectId(id)) return null;
  return toRecord(await db.user.findUnique({ where: { id }, select: AUTH_FIELDS }));
}

/** Creates an account in a team. A new admin passes the team made for them at sign-up. */
export async function createUser(input: {
  email: string;
  name: string;
  passwordHash: string;
  role: Role;
  workspaceId: string;
  repId?: string | null;
}): Promise<UserRecord> {
  return toRecord(await db.user.create({ data: { ...input, repId: input.repId ?? null }, select: AUTH_FIELDS })) as UserRecord;
}

/** Stamps the sign-in time and, when the cost has been raised, stores a stronger hash. */
export async function recordSignIn(id: string, newHash: string | null): Promise<void> {
  await db.user.update({
    where: { id },
    data: { lastSignInAt: new Date(), ...(newHash ? { passwordHash: newHash } : {}) },
  });
}

/** @returns Ids of the team's admin accounts, the people told when a rep finishes a day */
export async function listAdminIds(workspaceId: string): Promise<string[]> {
  const users = await db.user.findMany({ where: { workspaceId }, select: { id: true, role: true } });
  return users.filter((user) => resolveRole(user.role) === "ADMIN").map((user) => user.id);
}

/**
 * The sign-in accounts that belong to reps, keyed by rep id.
 *
 * @param repIds - Only these reps; all reps when left out
 */
export async function loadRepAccounts(repIds?: string[]): Promise<Map<string, { userId: string; email: string; lastSignInAt: Date | null }>> {
  const users = await db.user.findMany({
    where: repIds ? { repId: { in: repIds.filter(isObjectId) } } : { repId: { not: null } },
    select: { id: true, email: true, repId: true, lastSignInAt: true },
  });
  return new Map(
    users.flatMap((user) => (user.repId ? [[user.repId, { userId: user.id, email: user.email, lastSignInAt: user.lastSignInAt }]] : [])),
  );
}
