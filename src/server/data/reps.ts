import { z } from "zod";

import { REP_COLORS } from "@/components/ui/rep-colors";
import { db } from "@/lib/db";

import { isObjectId } from "../dates";
import { fail, failFromZod, ok, type ActionResult } from "../result";
import type { RepInput, RepView, VisitStatus } from "../types";
import { toRepView } from "./mappers";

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

/** Three starter reps, so a new team can try planning straight away. */
export const SAMPLE_REPS: readonly RepInput[] = [
  { name: "Aarav Shrestha", phone: "+977 980-1000101", color: REP_COLORS[0].hex },
  { name: "Sita Gurung", phone: "+977 980-1000102", color: REP_COLORS[2].hex },
  { name: "Bikash Tamang", phone: "+977 980-1000103", color: REP_COLORS[5].hex },
];

/** @returns Every rep, oldest first, with planned and done visits across all plans */
export async function loadReps(): Promise<RepView[]> {
  const [reps, routeDays] = await Promise.all([
    db.salesRep.findMany({ orderBy: { createdAt: "asc" } }),
    db.routeDay.findMany({ select: { repId: true, stops: { select: { status: true } } } }),
  ]);
  const statusesByRep = new Map<string, VisitStatus[]>();
  for (const day of routeDays) {
    const statuses = statusesByRep.get(day.repId) ?? [];
    statuses.push(...day.stops.map((stop) => stop.status));
    statusesByRep.set(day.repId, statuses);
  }
  return reps.map((rep) => toRepView(rep, statusesByRep.get(rep.id) ?? []));
}

/** Add a rep. A new rep is active and has no visits. */
export async function createRep(input: unknown): Promise<ActionResult<RepView>> {
  const parsed = repInputSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const rep = await db.salesRep.create({ data: parsed.data });
  return ok(toRepView(rep, []));
}

/** Change a rep's name, phone and colour. */
export async function updateRep(id: unknown, input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = repInputSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  return changeRep(id, parsed.data);
}

/** Switch a rep on or off. An inactive rep cannot be put on a new plan. */
export async function setRepActive(id: unknown, active: unknown): Promise<ActionResult<{ id: string }>> {
  if (typeof active !== "boolean") return fail("Choose whether the rep is active or not.", "invalid");
  return changeRep(id, { active });
}

async function changeRep(
  id: unknown,
  data: { name?: string; phone?: string | null; color?: string; active?: boolean },
): Promise<ActionResult<{ id: string }>> {
  if (!isObjectId(id)) return fail(MISSING_REP, "not_found");
  const changed = await db.salesRep.updateMany({ where: { id }, data });
  return changed.count === 0 ? fail(MISSING_REP, "not_found") : ok({ id });
}

/** Delete a rep. Plans they were on keep their routes and show "Removed rep". */
export async function deleteRep(id: unknown): Promise<ActionResult<{ id: string }>> {
  if (!isObjectId(id)) return fail(MISSING_REP, "not_found");
  const deleted = await db.salesRep.deleteMany({ where: { id } });
  return deleted.count === 0 ? fail(MISSING_REP, "not_found") : ok({ id });
}

/** Add the three sample reps, but only to an empty team. */
export async function addSampleReps(): Promise<ActionResult<{ added: number }>> {
  const existing = await db.salesRep.count();
  if (existing > 0) {
    return fail("Sample reps are only added to an empty team, and you already have reps.", "invalid");
  }
  // One at a time, so createdAt differs and the list order is the order here.
  for (const rep of SAMPLE_REPS) {
    await db.salesRep.create({ data: { name: rep.name, phone: rep.phone ?? null, color: rep.color } });
  }
  return ok({ added: SAMPLE_REPS.length });
}
