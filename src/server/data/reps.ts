import { z } from "zod";

import { REP_COLORS } from "@/components/ui/rep-colors";
import { db } from "@/lib/db";

import { isObjectId } from "../dates";
import { fail, failFromZod, ok, type ActionResult } from "../result";
import type { RepJourneySummary, RepView, VisitStatus } from "../types";
import { toRepView } from "./mappers";
import { loadRepAccounts } from "./users";

const NAME_MIN_LENGTH = 2;
const NAME_MAX_LENGTH = 60;
const PHONE_MIN_DIGITS = 7;
const PHONE_MAX_DIGITS = 15;
// Loose on purpose: reps type numbers with spaces, dashes, brackets or a country code.
const PHONE_CHARACTERS = /^\+?[\d\s().-]+$/;
const PALETTE_HEXES: readonly string[] = REP_COLORS.map((color) => color.hex);
const MISSING_REP = "That rep no longer exists. Refresh the page to see the current team.";

function isLikelyPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, "").length;
  return PHONE_CHARACTERS.test(phone) && digits >= PHONE_MIN_DIGITS && digits <= PHONE_MAX_DIGITS;
}

const trimmed = (value: unknown) => (typeof value === "string" ? value.trim() : value);

/** What a rep form may send. An empty phone is stored as none. */
export const repInputSchema = z.object({
  name: z.preprocess(
    trimmed,
    z
      .string("Enter the rep's name.")
      .min(NAME_MIN_LENGTH, `Enter a name of at least ${NAME_MIN_LENGTH} characters.`)
      .max(NAME_MAX_LENGTH, `Keep the name to ${NAME_MAX_LENGTH} characters or fewer.`),
  ),
  phone: z
    .preprocess(
      (value) => (trimmed(value) === "" ? null : trimmed(value)),
      z
        .string("Enter the phone number as digits.")
        .refine(isLikelyPhone, "Enter a phone number with 7 to 15 digits, or leave it empty.")
        .nullish(),
    )
    .transform((phone) => phone ?? null),
  color: z.preprocess(
    (value) => (typeof value === "string" ? value.trim().toLowerCase() : value),
    z
      .string("Pick a colour for the rep.")
      .refine((hex) => PALETTE_HEXES.includes(hex), "Pick one of the colours shown."),
  ),
});

/** The first palette colour nobody on the team uses yet, so a new rep stands out on the map. */
export async function freeColor(workspaceId: string): Promise<string> {
  const used = new Set((await db.salesRep.findMany({ where: { workspaceId }, select: { color: true } })).map((rep) => rep.color));
  return (REP_COLORS.find((color) => !used.has(color.hex)) ?? REP_COLORS[used.size % REP_COLORS.length]).hex;
}

/** @returns The team's reps, oldest first, with planned and done visits across all plans */
export async function loadReps(workspaceId: string): Promise<RepView[]> {
  const reps = await db.salesRep.findMany({ where: { workspaceId }, orderBy: { createdAt: "asc" } });
  const [routeDays, accounts, journeys] = await Promise.all([
    db.routeDay.findMany({ where: { workspaceId }, select: { repId: true, stops: { select: { status: true } } } }),
    loadRepAccounts(reps.map((rep) => rep.id)),
    db.journey.findMany({
      where: { workspaceId },
      orderBy: { startedAt: "desc" },
      select: { repId: true, startedAt: true, lastSeenAt: true, endedAt: true },
    }),
  ]);
  // Newest first, so the first journey seen for a rep is their latest.
  const lastJourneys = new Map<string, RepJourneySummary>();
  for (const journey of journeys) {
    if (lastJourneys.has(journey.repId)) continue;
    lastJourneys.set(journey.repId, {
      startedAt: journey.startedAt.toISOString(),
      lastSeenAt: journey.lastSeenAt.toISOString(),
      endedAt: journey.endedAt?.toISOString() ?? null,
    });
  }
  const statusesByRep = new Map<string, VisitStatus[]>();
  for (const day of routeDays) {
    const statuses = statusesByRep.get(day.repId) ?? [];
    statuses.push(...day.stops.map((stop) => stop.status));
    statusesByRep.set(day.repId, statuses);
  }
  return reps.map((rep) => {
    const account = accounts.get(rep.id);
    const view = account
      ? {
          email: account.email,
          lastSignInAt: account.lastSignInAt?.toISOString() ?? null,
          signInCount: account.signInCount,
          createdAt: account.createdAt.toISOString(),
        }
      : null;
    return toRepView(rep, statusesByRep.get(rep.id) ?? [], view, lastJourneys.get(rep.id) ?? null);
  });
}

/** Change a rep's name, phone and colour. */
export async function updateRep(workspaceId: string, id: unknown, input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = repInputSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  return changeRep(workspaceId, id, parsed.data);
}

/** Switch a rep on or off. An inactive rep cannot be put on a new plan. */
export async function setRepActive(workspaceId: string, id: unknown, active: unknown): Promise<ActionResult<{ id: string }>> {
  if (typeof active !== "boolean") return fail("Choose whether the rep is active or not.", "invalid");
  return changeRep(workspaceId, id, { active });
}

async function changeRep(
  workspaceId: string,
  id: unknown,
  data: { name?: string; phone?: string | null; color?: string; active?: boolean },
): Promise<ActionResult<{ id: string }>> {
  if (!isObjectId(id)) return fail(MISSING_REP, "not_found");
  const changed = await db.salesRep.updateMany({ where: { id, workspaceId }, data });
  return changed.count === 0 ? fail(MISSING_REP, "not_found") : ok({ id });
}

/**
 * Delete a rep. Plans they were on keep their routes and show "Removed rep". Their login goes too,
 * so nobody can sign in as a rep who no longer exists.
 */
export async function deleteRep(workspaceId: string, id: unknown): Promise<ActionResult<{ id: string }>> {
  if (!isObjectId(id)) return fail(MISSING_REP, "not_found");
  const deleted = await db.salesRep.deleteMany({ where: { id, workspaceId } });
  if (deleted.count === 0) return fail(MISSING_REP, "not_found");
  await Promise.all([removeRepLogins(id), db.journey.deleteMany({ where: { repId: id } })]);
  return ok({ id });
}

/** Deletes the sign-in accounts linked to a rep, with their devices and inbox. */
export async function removeRepLogins(repId: string): Promise<number> {
  const users = await db.user.findMany({ where: { repId }, select: { id: true } });
  const userIds = users.map((user) => user.id);
  if (userIds.length === 0) return 0;
  await db.$transaction([
    db.pushSubscription.deleteMany({ where: { userId: { in: userIds } } }),
    db.notification.deleteMany({ where: { userId: { in: userIds } } }),
    db.user.deleteMany({ where: { id: { in: userIds } } }),
  ]);
  return userIds.length;
}

