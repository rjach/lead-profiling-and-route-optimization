import type { Lead, Plan, RouteDay, RouteStop, SalesRep } from "@prisma/client";
import { z } from "zod";

import { PLAN_RULES_BY_SHIFT, type PlanShift } from "@/lib/config";
import { scoreLead, workingDays, type PlanRules } from "@/lib/engine";

import { fromDay, toDay } from "../dates";
import { fail, failFromZod, ok, type ActionResult } from "../result";
import type { Day, PlanHorizon, PlanSummary, RepTotals, RouteDayView, StopView, VisitStatus } from "../types";
import { countProgress, roundKm, toEngineLead, toPlanRep } from "./mappers";

export const PLAN_NAME_MAX_LENGTH = 80;
const NOTE_MAX_LENGTH = 500;
const MAX_YEARS_AHEAD = 1;
const VISIT_STATUSES = ["PLANNED", "VISITED", "SKIPPED", "NOT_INTERESTED"] as const;

const trimmed = (value: unknown) => (typeof value === "string" ? value.trim() : value);
const emptyAsMissing = (value: unknown) => (trimmed(value) === "" ? undefined : trimmed(value));

const nameTooLong = `Keep the plan name to ${PLAN_NAME_MAX_LENGTH} characters or fewer.`;

/** A plan name typed by the manager. */
export const planNameSchema = z.preprocess(
  trimmed,
  z.string("Enter a name for the plan.").min(1, "Enter a name for the plan.").max(PLAN_NAME_MAX_LENGTH, nameTooLong),
);

/** What the new-plan form may send. An empty name means "name it for me". */
export const createPlanSchema = z.object({
  name: z.preprocess(emptyAsMissing, z.string().max(PLAN_NAME_MAX_LENGTH, nameTooLong).optional()),
  startDate: z
    .string("Pick the day the plan starts.")
    .refine((day) => fromDay(day) !== null, "Pick the day the plan starts."),
  horizon: z.enum(["WEEK", "MONTH"], "Choose a week or a month."),
  repIds: z.array(z.string(), "Pick at least one rep for the plan.").min(1, "Pick at least one rep for the plan."),
  shift: z.enum(["MORNING", "FULL_DAY"], "Choose a morning or a full day."),
});

export type ParsedCreatePlan = {
  name?: string;
  startDate: Date;
  horizon: PlanHorizon;
  repIds: string[];
  shift: PlanShift;
};

/**
 * Check the new-plan form.
 *
 * @param today - Today at the office, the point "a year away" is measured from
 * @returns The parsed input, or field errors
 */
export function parseCreatePlan(input: unknown, today: Day): ActionResult<ParsedCreatePlan> {
  const parsed = createPlanSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const startDate = fromDay(parsed.data.startDate) as Date;
  const latest = fromDay(today) as Date;
  latest.setUTCFullYear(latest.getUTCFullYear() + MAX_YEARS_AHEAD);
  if (startDate > latest) {
    const message = "Pick a start date within the next year.";
    return fail(message, "invalid", { startDate: message });
  }
  return ok({ ...parsed.data, startDate, repIds: [...new Set(parsed.data.repIds)] });
}

/** What marking a stop may send. Leaving `note` out keeps the note already there. */
export const setStopStatusSchema = z.object({
  routeDayId: z.string(),
  leadId: z.string(),
  status: z.enum(VISIT_STATUSES, "Choose planned, visited, skipped or not interested."),
  note: z
    .preprocess(
      (value) => (trimmed(value) === "" ? null : trimmed(value)),
      z.string().max(NOTE_MAX_LENGTH, `Keep the note to ${NOTE_MAX_LENGTH} characters or fewer.`).nullish(),
    )
    .optional(),
});

const dayAndMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const monthAndYear = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

/**
 * The name a plan gets when the manager leaves it empty.
 *
 * @param days - The plan's working days, in order
 * @returns "Week of 28 Dec" for a week. For a month, the month most of its
 *   days fall in, e.g. "January 2027" for 28 Dec to 27 Jan.
 */
export function defaultPlanName(horizon: PlanHorizon, days: Date[]): string {
  if (horizon === "WEEK") return `Week of ${dayAndMonth.format(days[0])}`;
  const middleDay = days[Math.floor(days.length / 2)];
  return monthAndYear.format(middleDay);
}

/** @returns The shift whose preset rules these are, or null for rules that match neither */
export function shiftOf(rules: PlanRules): PlanShift | null {
  const shifts = Object.keys(PLAN_RULES_BY_SHIFT) as PlanShift[];
  const matches = (shift: PlanShift) => {
    const preset = PLAN_RULES_BY_SHIFT[shift];
    return (Object.keys(preset) as (keyof PlanRules)[]).every((key) => preset[key] === rules[key]);
  };
  return shifts.find(matches) ?? null;
}

/** @returns The stored stop as screens read it */
export function toStopView(stop: RouteStop): StopView {
  return { ...stop, note: stop.note ?? null };
}

/** @returns The stored route day as screens read it, stops in visiting order */
export function toRouteDayView(day: Pick<RouteDay, "id" | "repId" | "date" | "stops" | "totals">): RouteDayView {
  return {
    id: day.id,
    repId: day.repId,
    date: toDay(day.date),
    stops: day.stops.map(toStopView).sort((a, b) => a.order - b.order),
    totals: day.totals,
  };
}

/**
 * @param stopStatuses - The status of every stop on the plan
 * @param repsById - Stored reps. One that is missing shows as a removed rep.
 * @returns The plan as a list row: dates, reps, sizes, totals and progress
 */
export function toPlanSummary(
  plan: Plan,
  stopStatuses: VisitStatus[],
  repsById: ReadonlyMap<string, SalesRep>,
): PlanSummary {
  const days = workingDays(plan.startDate, plan.horizon);
  return {
    id: plan.id,
    name: plan.name,
    startDate: toDay(plan.startDate),
    endDate: toDay(days[days.length - 1]),
    horizon: plan.horizon,
    repCount: plan.repIds.length,
    reps: plan.repIds.map((repId) => toPlanRep(repId, repsById.get(repId))),
    dayCount: days.length,
    totals: plan.totals,
    backlogCount: plan.backlog.length,
    progress: countProgress(stopStatuses),
    createdAt: plan.createdAt.toISOString(),
  };
}

/**
 * Add up each rep's share of a plan.
 *
 * @param leadsById - The leads in the plan's stops, to tell which visits are HIGH
 * @returns One entry per rep, in the order of `repIds`
 */
export function sumRepTotals(
  repIds: string[],
  routeDays: RouteDayView[],
  leadsById: Map<string, Lead>,
): RepTotals[] {
  return repIds.map((repId) => {
    const days = routeDays.filter((day) => day.repId === repId);
    const stops = days.flatMap((day) => day.stops);
    const isHigh = (leadId: string) => {
      const lead = leadsById.get(leadId);
      return lead !== undefined && scoreLead(toEngineLead(lead)).band === "HIGH";
    };
    return {
      repId,
      visits: stops.length,
      points: stops.reduce((sum, stop) => sum + stop.points, 0),
      km: roundKm(days.reduce((sum, day) => sum + day.totals.km, 0)),
      highVisits: stops.filter((stop) => isHigh(stop.leadId)).length,
      daysWorked: days.filter((day) => day.stops.length > 0).length,
    };
  });
}
