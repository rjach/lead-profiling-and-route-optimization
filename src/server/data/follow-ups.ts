import { z } from "zod";

import { db } from "@/lib/db";

import { fromDay, isObjectId, officeToday, toDay } from "../dates";
import { fail, failFromZod, ok, type ActionResult } from "../result";
import type { Day, FollowUpView } from "../types";
import { toPlanRep } from "./mappers";

const NOTE_MAX_LENGTH = 500;
const MAX_YEARS_AHEAD = 1;
const PICK_A_DAY = "Pick the day to go back.";
const MISSING_FOLLOW_UP = "That follow-up no longer exists. Refresh the page to see the current ones.";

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

/** @returns Ids of the leads that have an open follow-up */
export async function openFollowUpLeadIds(): Promise<string[]> {
  const followUps = await db.followUp.findMany({ where: IS_OPEN, select: { leadId: true } });
  return followUps.map((followUp) => followUp.leadId);
}

/** @returns Every open follow-up, earliest first. One whose lead was deleted is left out. */
export async function loadFollowUps(): Promise<FollowUpView[]> {
  const followUps = await db.followUp.findMany({ where: IS_OPEN, orderBy: { dueDate: "asc" } });
  const [leads, reps] = await Promise.all([
    db.lead.findMany({ where: { id: { in: followUps.map((each) => each.leadId) } } }),
    db.salesRep.findMany({ where: { id: { in: followUps.map((each) => each.repId) } } }),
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

/** Book a follow-up, or move the one the lead already has. */
export async function setFollowUp(
  input: unknown,
  options: { today?: Day } = {},
): Promise<ActionResult<{ id: string }>> {
  const parsed = parseFollowUp(input, options.today ?? officeToday());
  if (!parsed.ok) return parsed;
  const { leadId, repId, dueDate, note } = parsed.data;
  const [leadCount, repCount] = await Promise.all([
    db.lead.count({ where: { id: leadId } }),
    db.salesRep.count({ where: { id: repId } }),
  ]);
  if (leadCount === 0) return fail("That lead no longer exists. Refresh the page.", "not_found");
  if (repCount === 0) return fail("That rep was removed, so they cannot take a follow-up.", "not_found");

  const booking = { repId, dueDate, note, doneAt: null };
  const saved = await db.followUp.upsert({ where: { leadId }, create: { leadId, ...booking }, update: booking });
  return ok({ id: saved.id });
}

/** Close a follow-up, or open it again. */
export async function setFollowUpDone(id: unknown, done: boolean): Promise<ActionResult<{ id: string }>> {
  if (!isObjectId(id)) return fail(MISSING_FOLLOW_UP, "not_found");
  const changed = await db.followUp.updateMany({ where: { id }, data: { doneAt: done ? new Date() : null } });
  return changed.count === 0 ? fail(MISSING_FOLLOW_UP, "not_found") : ok({ id });
}

/** Remove a follow-up that is no longer wanted. */
export async function deleteFollowUp(id: unknown): Promise<ActionResult<{ id: string }>> {
  if (!isObjectId(id)) return fail(MISSING_FOLLOW_UP, "not_found");
  const removed = await db.followUp.deleteMany({ where: { id } });
  return removed.count === 0 ? fail(MISSING_FOLLOW_UP, "not_found") : ok({ id });
}
