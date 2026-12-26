import { Prisma, type PrismaClient } from "@prisma/client";

const LOCK_ID = "lead-search";
// Longer than a search request can run, so a crashed request frees the lock by itself.
const LOCK_TTL_MS = 3 * 60 * 1000;
const UNLOCKED = new Date(0);
const UNIQUE_CONSTRAINT_FAILED = "P2002";

/** Another lead search is still running. */
export class LeadSearchBusyError extends Error {
  constructor() {
    super("A lead search is already running. Try again when it finishes.");
    this.name = "LeadSearchBusyError";
  }
}

async function ensureLockExists(db: PrismaClient): Promise<void> {
  try {
    await db.leadSearchLock.upsert({
      where: { id: LOCK_ID },
      create: { id: LOCK_ID, lockedUntil: UNLOCKED },
      update: {},
    });
  } catch (error) {
    // Two first-ever requests can both try to create the row. One wins, which is fine.
    const lostCreateRace =
      error instanceof Prisma.PrismaClientKnownRequestError && error.code === UNIQUE_CONSTRAINT_FAILED;
    if (!lostCreateRace) throw error;
  }
}

/**
 * Run `work` while holding the lead search lock.
 *
 * Searches cost money and write leads, so two must never run at once (a
 * double-click on "find more leads" would otherwise pay for the same search twice).
 *
 * @throws LeadSearchBusyError when another search holds the lock
 */
export async function withLeadSearchLock<T>(db: PrismaClient, work: () => Promise<T>): Promise<T> {
  await ensureLockExists(db);
  const now = new Date();
  const claimed = await db.leadSearchLock.updateMany({
    where: { id: LOCK_ID, lockedUntil: { lt: now } },
    data: { lockedUntil: new Date(now.getTime() + LOCK_TTL_MS) },
  });
  if (claimed.count === 0) throw new LeadSearchBusyError();
  try {
    return await work();
  } finally {
    await db.leadSearchLock.update({ where: { id: LOCK_ID }, data: { lockedUntil: UNLOCKED } });
  }
}
