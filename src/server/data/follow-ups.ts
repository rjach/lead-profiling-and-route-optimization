import { z } from "zod";

import { db } from "@/lib/db";

import { actsFor, type Actor } from "../access";
import { fromDay, isObjectId, officeToday, toDay } from "../dates";
import { fail, failFromZod, forbidden, ok, type ActionResult } from "../result";
import type { Day, FollowUpView } from "../types";
import { toPlanRep } from "./mappers";

const NOTE_MAX_LENGTH = 500;
const MAX_YEARS_AHEAD = 1;
const PICK_A_DAY = "Pick the day to go back.";
const MISSING_FOLLOW_UP = "That follow-up no longer exists. Refresh the page to see the current ones.";
const NOT_YOUR_FOLLOW_UP = "This follow-up belongs to another rep, so only an admin can change it.";

const followUpSchema = z.object({
  leadId: z.string().refine(isObjectId, "That lead no longer exists."),
  repId: z.string().refine(isObjectId, "That rep no longer exists."),
  dueDate: z.string(PICK_A_DAY).refine((day) => fromDay(day) !== null, PICK_A_DAY),
  note: z
    .string()
    .trim()
    .max(NOTE_MAX_LENGTH, `Keep the note to ${NOTE_MAX_LENGTH} characters or fewer.`)
    .nullish()
    .transform((note) => note || null),
});

type ParsedFollowUp = { leadId: string; repId: string; dueDate: Date; note: string | null };

/**
 * Check a follow-up before it is saved.
 *
 * @param today - Today at the office. The follow-up must fall after it, within a year.
 */
export function parseFollowUp(input: unknown, today: Day): ActionResult<ParsedFollowUp> {
  const parsed = followUpSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const dueDate = fromDay(parsed.data.dueDate) as Date;
  const latest = fromDay(today) as Date;
  latest.setUTCFullYear(latest.getUTCFullYear() + MAX_YEARS_AHEAD);
  if (parsed.data.dueDate <= today || dueDate > latest) {
    const message = "Pick a day after today, within the next year.";
    return fail(message, "invalid", { dueDate: message });
  }
  return ok({ ...parsed.data, dueDate });
}

// MongoDB skips rows where the field is missing when asked for null, so both are covered.
const IS_OPEN = { OR: [{ doneAt: null }, { doneAt: { isSet: false } }] };

/** @returns Ids of the team's leads that have an open follow-up */
export async function openFollowUpLeadIds(workspaceId: string): Promise<string[]> {
  const followUps = await db.followUp.findMany({ where: { AND: [IS_OPEN, { workspaceId }] }, select: { leadId: true } });
  return followUps.map((followUp) => followUp.leadId);
}

/**
 * @param repId - Only this rep's follow-ups; the whole team's when left out
 * @returns The team's open follow-ups, earliest first. One whose lead was deleted is left out.
 */
export async function loadFollowUps(workspaceId: string, repId?: string): Promise<FollowUpView[]> {
  if (repId !== undefined && !isObjectId(repId)) return [];
  const followUps = await db.followUp.findMany({
    where: { AND: [IS_OPEN, { workspaceId }, ...(repId ? [{ repId }] : [])] },
    orderBy: { dueDate: "asc" },
  });
  const [leads, reps] = await Promise.all([
    db.lead.findMany({ where: { workspaceId, id: { in: followUps.map((each) => each.leadId) } } }),
    db.salesRep.findMany({ where: { workspaceId, id: { in: followUps.map((each) => each.repId) } } }),
  ]);
  const leadsById = new Map(leads.map((lead) => [lead.id, lead]));
  const repsById = new Map(reps.map((rep) => [rep.id, rep]));
  return followUps.flatMap(({ id, leadId, repId, dueDate, note }) => {
    const lead = leadsById.get(leadId);
    if (!lead) return [];
    const { name: leadName, address, phone } = lead;
    const rep = toPlanRep(repId, repsById.get(repId));
    return [{ id, leadId, leadName, address, phone, rep, dueDate: toDay(dueDate), note }];
  });
}

/**
 * Book or move a follow-up. Only admins may change the team's schedule.
 */
export async function setFollowUp(
  input: unknown,
  actor: Actor,
  options: { today?: Day } = {},
): Promise<ActionResult<{ id: string }>> {
  const parsed = parseFollowUp(input, options.today ?? officeToday());
  if (!parsed.ok) return parsed;
  const { leadId, repId, dueDate, note } = parsed.data;
  if (actor.role !== "ADMIN") return forbidden();
  const { workspaceId } = actor;
  const [leadCount, repCount] = await Promise.all([
    db.lead.count({ where: { id: leadId, workspaceId } }),
    db.salesRep.count({ where: { id: repId, workspaceId } }),
  ]);
  if (leadCount === 0) return fail("That lead no longer exists. Refresh the page.", "not_found");
  if (repCount === 0) return fail("That rep was removed, so they cannot take a follow-up.", "not_found");

  const booking = { repId, dueDate, note, doneAt: null };
  const saved = await db.followUp.upsert({ where: { leadId }, create: { leadId, workspaceId, ...booking }, update: booking });
  return ok({ id: saved.id });
}

/** Fails unless the person may change this follow-up. */
async function checkOwner(id: string, actor: Actor): Promise<ActionResult<null>> {
  const followUp = await db.followUp.findFirst({ where: { id, workspaceId: actor.workspaceId }, select: { repId: true } });
  if (!followUp) return fail(MISSING_FOLLOW_UP, "not_found");
  return actsFor(actor, followUp.repId) ? ok(null) : forbidden(NOT_YOUR_FOLLOW_UP);
}

/** Close a follow-up, or open it again. */
export async function setFollowUpDone(id: unknown, done: boolean, actor: Actor): Promise<ActionResult<{ id: string }>> {
  if (!isObjectId(id)) return fail(MISSING_FOLLOW_UP, "not_found");
  const allowed = await checkOwner(id, actor);
  if (!allowed.ok) return allowed;
  const changed = await db.followUp.updateMany({
    where: { id, workspaceId: actor.workspaceId },
    data: { doneAt: done ? new Date() : null },
  });
  return changed.count === 0 ? fail(MISSING_FOLLOW_UP, "not_found") : ok({ id });
}

/** Remove a follow-up that is no longer wanted. */
export async function deleteFollowUp(id: unknown, actor: Actor): Promise<ActionResult<{ id: string }>> {
  if (actor.role !== "ADMIN") return forbidden();
  if (!isObjectId(id)) return fail(MISSING_FOLLOW_UP, "not_found");
  const allowed = await checkOwner(id, actor);
  if (!allowed.ok) return allowed;
  const removed = await db.followUp.deleteMany({ where: { id, workspaceId: actor.workspaceId } });
  return removed.count === 0 ? fail(MISSING_FOLLOW_UP, "not_found") : ok({ id });
}
