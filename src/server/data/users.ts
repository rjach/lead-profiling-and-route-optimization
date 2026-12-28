import { db } from "@/lib/db";
import { resolveRole, type Role } from "@/lib/auth/roles";
import { ACTIVE_STAMP_EVERY_MS, isOnline, latest } from "@/lib/presence";

import { isObjectId } from "../dates";
import type { TeamPresence } from "../types";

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

/**
 * Stamps the sign-in time, counts it, and, when the cost has been raised, stores a stronger hash.
 *
 * @returns How many times this account has now signed in, so 1 is the first time
 */
export async function recordSignIn(id: string, newHash: string | null): Promise<number> {
  const user = await db.user.update({
    where: { id },
    data: { lastSignInAt: new Date(), signInCount: { increment: 1 }, ...(newHash ? { passwordHash: newHash } : {}) },
    select: { signInCount: true },
  });
  return user.signInCount ?? 1;
}

/**
 * Notes that this person has Rounds open. Skipped when they were stamped in the last 30 seconds,
 * so a tab polling every 10 seconds writes at most a third of the time.
 */
export async function markActive(userId: string, now: Date = new Date()): Promise<void> {
  if (!isObjectId(userId)) return;
  const staleBefore = new Date(now.getTime() - ACTIVE_STAMP_EVERY_MS);
  await db.user.updateMany({
    // Unset on accounts that have never been stamped, which Mongo tells apart from null.
    where: { id: userId, OR: [{ lastActiveAt: { isSet: false } }, { lastActiveAt: null }, { lastActiveAt: { lt: staleBefore } }] },
    data: { lastActiveAt: now },
  });
}

/**
 * Who on the team has Rounds open. Read on every request rather than cached, because it changes
 * every few seconds. Signing in also counts as being active.
 *
 * @returns Each rep login's presence, keyed by rep id
 */
export async function loadTeamPresence(workspaceId: string, now: Date = new Date()): Promise<TeamPresence> {
  const users = isObjectId(workspaceId)
    ? await db.user.findMany({
        where: { workspaceId, repId: { not: null } },
        select: { repId: true, lastActiveAt: true, lastSignInAt: true },
      })
    : [];
  const byRep: TeamPresence["byRep"] = {};
  for (const user of users) {
    if (!user.repId) continue;
    const lastActive = latest([user.lastActiveAt, user.lastSignInAt]);
    byRep[user.repId] = { online: isOnline(lastActive, now), lastActiveAt: lastActive?.toISOString() ?? null };
  }
  return { checkedAt: now.toISOString(), byRep };
}

/** What the Reps screen shows about a rep's login. */
export type RepAccountRecord = { userId: string; email: string; lastSignInAt: Date | null; signInCount: number; createdAt: Date };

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
export async function loadRepAccounts(repIds?: string[]): Promise<Map<string, RepAccountRecord>> {
  const users = await db.user.findMany({
    where: repIds ? { repId: { in: repIds.filter(isObjectId) } } : { repId: { not: null } },
    select: { id: true, email: true, repId: true, lastSignInAt: true, signInCount: true, createdAt: true },
  });
  return new Map(
    users.flatMap((user) =>
      user.repId
        ? [
            [
              user.repId,
              {
                userId: user.id,
                email: user.email,
                lastSignInAt: user.lastSignInAt,
                signInCount: user.signInCount ?? 0,
                createdAt: user.createdAt,
              },
            ],
          ]
        : [],
    ),
  );
}
