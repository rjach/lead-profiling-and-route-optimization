import type { Lead, Plan, RouteDay, RouteStop, SaleResult, SalesRep } from "@prisma/client";
import { z } from "zod";

import { PLAN_RULES_BY_SHIFT, readTravelMode, TRAVEL_MODES, type PlanShift, type PlanTravelMode } from "@/lib/config";
import { scoreLead, workingDays, type PlanRules } from "@/lib/engine";
import { MAX_CUSTOM_DAYS, MIN_CUSTOM_DAYS } from "@/lib/engine/calendar";

import { fromDay, toDay } from "../dates";
import { fail, failFromZod, ok, type ActionResult } from "../result";
import type { Day, PlanHorizon, PlanSummary, RepTotals, RouteDayView, SaleView, StopView, VisitStatus } from "../types";
import { countProgress, roundKm, toEngineLead, toPlanRep } from "./mappers";

export const PLAN_NAME_MAX_LENGTH = 80;
const NOTE_MAX_LENGTH = 500;
const MAX_YEARS_AHEAD = 1;
const VISIT_STATUSES = ["PLANNED", "VISITED", "SKIPPED", "NOT_INTERESTED"] as const;
export const SALE_OUTCOMES = ["INTERESTED", "SAMPLE_LEFT", "ORDER_PLACED"] as const;
export const CONTACT_NAME_MAX_LENGTH = 80;
/** Far above any real order, so a stray extra digit is caught. */
export const ORDER_VALUE_MAX = 100_000_000;

const trimmed = (value: unknown) => (typeof value === "string" ? value.trim() : value);
const emptyAsMissing = (value: unknown) => (trimmed(value) === "" ? undefined : trimmed(value));

const nameTooLong = `Keep the plan name to ${PLAN_NAME_MAX_LENGTH} characters or fewer.`;
const dayCountRange = `Enter from ${MIN_CUSTOM_DAYS} to ${MAX_CUSTOM_DAYS} working days.`;

/** A typed count arrives as a number from the form and as text from the forecast URL. */
const asCount = (value: unknown) => {
  // The form sends null for the fixed lengths, which have no count of their own.
  if (value === null) return undefined;
  const clean = emptyAsMissing(value);
  return typeof clean === "string" ? Number(clean) : clean;
};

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
  horizon: z.enum(["WEEK", "MONTH", "CUSTOM"], "Choose 7 days, 1 month or a custom length."),
  /** Working days of a CUSTOM plan. Ignored for the fixed lengths. */
  dayCount: z.preprocess(
    asCount,
    z.int(dayCountRange).min(MIN_CUSTOM_DAYS, dayCountRange).max(MAX_CUSTOM_DAYS, dayCountRange).optional(),
  ),
  repIds: z.array(z.string(), "Pick at least one rep for the plan.").min(1, "Pick at least one rep for the plan."),
  shift: z.enum(["MORNING", "FULL_DAY"], "Choose a morning or a full day."),
  /** How the reps get between stops. Left out by older callers, which planned for riding. */
  travelMode: z.preprocess(emptyAsMissing, z.enum(TRAVEL_MODES, "Choose walk or ride.").default("drive")),
}).superRefine((input, context) => {
  if (input.horizon === "CUSTOM" && input.dayCount === undefined) {
    context.addIssue({ code: "custom", path: ["dayCount"], message: dayCountRange });
  }
});

export type ParsedCreatePlan = {
  name?: string;
  startDate: Date;
  horizon: PlanHorizon;
  /** Working days of a CUSTOM plan, null for the fixed lengths. */
  dayCount: number | null;
  repIds: string[];
  shift: PlanShift;
  travelMode: PlanTravelMode;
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
  const dayCount = parsed.data.horizon === "CUSTOM" ? (parsed.data.dayCount ?? null) : null;
  return ok({ ...parsed.data, dayCount, startDate, repIds: [...new Set(parsed.data.repIds)] });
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
  sale: z
    .object({
      outcome: z.enum(SALE_OUTCOMES, "Choose interested, sample left or order placed."),
      orderValue: z
        .number("Enter the order value as a number.")
        .positive("Enter an order value above zero, or leave it empty.")
        .max(ORDER_VALUE_MAX, "That order value looks too large. Check the number.")
        .nullish(),
      contactName: z.preprocess(
        (value) => (trimmed(value) === "" ? null : trimmed(value)),
        z.string().max(CONTACT_NAME_MAX_LENGTH, `Keep the name to ${CONTACT_NAME_MAX_LENGTH} characters or fewer.`).nullish(),
      ),
    })
    .nullish(),
});

type ParsedSale = NonNullable<z.infer<typeof setStopStatusSchema>["sale"]>;

/**
 * The sale to store after a stop change. Only a VISITED stop keeps one, and only an order has a value.
 *
 * @param sent - What the client sent: undefined keeps the stored sale, null clears it
 * @param stored - The sale already on the stop
 * @param now - The time a new sale is stamped with
 */
export function nextSale(
  status: VisitStatus,
  sent: ParsedSale | null | undefined,
  stored: SaleResult | null,
  now: Date,
): SaleResult | null {
  if (status !== "VISITED") return null;
  if (sent === undefined) return stored;
  if (sent === null) return null;
  return {
    outcome: sent.outcome,
    orderValue: sent.outcome === "ORDER_PLACED" ? (sent.orderValue ?? null) : null,
    contactName: sent.contactName ?? null,
    recordedAt: now,
  };
}

/** @returns The stored sale as screens read it */
export function toSaleView(sale: SaleResult | null | undefined): SaleView | null {
  if (!sale) return null;
  return {
    outcome: sale.outcome,
    orderValue: sale.orderValue ?? null,
    contactName: sale.contactName ?? null,
    recordedAt: sale.recordedAt.toISOString(),
  };
}

const dayAndMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const monthAndYear = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

/**
 * The name a plan gets when the manager leaves it empty.
 *
 * @param days - The plan's working days, in order
 * @returns "Week of 28 Dec" for a week. For a month, the month most of its
 *   days fall in, e.g. "January 2027" for 28 Dec to 27 Jan. For a custom length, its first and
 *   last days, e.g. "28 Dec to 8 Jan", or the one day.
 */
export function defaultPlanName(horizon: PlanHorizon, days: Date[]): string {
  if (horizon === "WEEK") return `Week of ${dayAndMonth.format(days[0])}`;
  if (horizon === "CUSTOM") {
    const [first, last] = [days[0], days[days.length - 1]];
    return days.length > 1 ? `${dayAndMonth.format(first)} to ${dayAndMonth.format(last)}` : dayAndMonth.format(first);
  }
  const middleDay = days[Math.floor(days.length / 2)];
  return monthAndYear.format(middleDay);
}

/** @returns The shift whose preset rules these are, or null for rules that match neither */
export function shiftOf(rules: PlanRules): PlanShift | null {
  const shifts = Object.keys(PLAN_RULES_BY_SHIFT) as PlanShift[];
  const matches = (shift: PlanShift) => {
    const preset = PLAN_RULES_BY_SHIFT[shift];
    // The pace follows how the reps travel, not the shift, so it is left out of the comparison.
    return (Object.keys(preset) as (keyof PlanRules)[])
      .filter((key) => key !== "minutesPerKm")
      .every((key) => preset[key] === rules[key]);
  };
  return shifts.find(matches) ?? null;
}

/** @returns The stored stop as screens read it */
export function toStopView(stop: RouteStop): StopView {
  return { ...stop, note: stop.note ?? null, sale: toSaleView(stop.sale) };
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
  const days = workingDays(plan.startDate, plan.horizon, plan.dayCount);
  return {
    id: plan.id,
    name: plan.name,
    startDate: toDay(plan.startDate),
    endDate: toDay(days[days.length - 1]),
    horizon: plan.horizon,
    travelMode: readTravelMode(plan.travelMode),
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
