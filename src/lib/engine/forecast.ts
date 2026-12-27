import { buildPlan } from "./planner";
import { isWorthVisiting, withScore } from "./scoring";
import { toMinutes } from "./time";
import type { PlanInput } from "./types";

/** Short enough to answer while the manager is still choosing reps. The saved plan searches longer. */
const FORECAST_TIME_BUDGET_MS = 500;
const FORECAST_MAX_ITERATIONS = 1500;
const MINUTES_PER_HOUR = 60;
const PERCENT = 100;
const ONE_DECIMAL = 10;

export type RepForecast = { repId: string; visits: number; km: number; hours: number };

export type PlanForecast = {
  dayCount: number;
  repCount: number;
  visits: number;
  points: number;
  km: number;
  /** HIGH and MEDIUM leads the plan may visit. */
  eligibleLeads: number;
  /** Share of those leads the plan visits, 0 to 100. */
  coveragePercent: number;
  /** Hours each rep is out across the whole plan, on average: from the shift start until back at the office. */
  hoursPerRep: number;
  /** The last day with a stop, when the plan visits every eligible lead. */
  finishesOn: Date | null;
  /** Working days the same team needs to visit every eligible lead at this pace. Null when no visit fits. */
  workingDaysToCoverAll: number | null;
  perRep: RepForecast[];
};

const oneDecimal = (value: number) => Math.round(value * ONE_DECIMAL) / ONE_DECIMAL;

/**
 * What a plan would give a team, worked out before anything is saved, so a manager sees how long the
 * work takes while choosing reps and dates. Runs a short planner search, so the numbers are close to
 * the saved plan's, not identical.
 *
 * @returns Visits, coverage, time out per rep, and how many working days covering every lead would take
 */
export function forecastPlan(input: PlanInput): PlanForecast {
  const { totals, routeDays } = buildPlan({
    ...input,
    timeBudgetMs: input.timeBudgetMs ?? FORECAST_TIME_BUDGET_MS,
    maxIterations: input.maxIterations ?? FORECAST_MAX_ITERATIONS,
  });
  const eligibleIds = new Set(input.leads.map(withScore).filter(isWorthVisiting).map((lead) => lead.id));
  const visitedEligible = new Set(
    routeDays.flatMap((day) => day.stops.map((stop) => stop.leadId)).filter((id) => eligibleIds.has(id)),
  ).size;
  const shiftStart = toMinutes(input.rules.shiftStart);

  const perRep = input.reps.map(({ id }) => {
    const days = routeDays.filter((day) => day.repId === id && day.stops.length > 0);
    const minutesOut = days.reduce((total, day) => total + toMinutes(day.totals.returnTime) - shiftStart, 0);
    return {
      repId: id,
      visits: days.reduce((total, day) => total + day.stops.length, 0),
      km: oneDecimal(days.reduce((total, day) => total + day.totals.km, 0)),
      hours: oneDecimal(minutesOut / MINUTES_PER_HOUR),
    };
  });

  const coversAll = eligibleIds.size > 0 && visitedEligible >= eligibleIds.size;
  const busyDates = routeDays.filter((day) => day.stops.length > 0).map((day) => day.date.getTime());
  const finishesOn = coversAll && busyDates.length > 0 ? new Date(Math.max(...busyDates)) : null;
  const dayCount = input.dates.length;

  return {
    dayCount,
    repCount: input.reps.length,
    visits: totals.visits,
    points: totals.points,
    km: oneDecimal(totals.km),
    eligibleLeads: eligibleIds.size,
    coveragePercent: eligibleIds.size === 0 ? 0 : (visitedEligible / eligibleIds.size) * PERCENT,
    hoursPerRep: perRep.length === 0 ? 0 : oneDecimal(perRep.reduce((total, rep) => total + rep.hours, 0) / perRep.length),
    finishesOn,
    workingDaysToCoverAll: daysToCoverAll({ coversAll, finishesOn, dates: input.dates, visitedEligible, eligible: eligibleIds.size }),
    perRep,
  };
}

/**
 * Inside the plan: the position of its last busy day. Beyond it: the eligible leads divided by the
 * pace the plan keeps, rounded up. The pace drops on later days as the near leads run out, so the
 * real figure can be higher; the screen says "about".
 */
function daysToCoverAll(input: {
  coversAll: boolean;
  finishesOn: Date | null;
  dates: Date[];
  visitedEligible: number;
  eligible: number;
}): number | null {
  const { coversAll, finishesOn, dates, visitedEligible, eligible } = input;
  if (eligible === 0) return 0;
  if (coversAll && finishesOn) return dates.findIndex((date) => date.getTime() === finishesOn.getTime()) + 1;
  if (visitedEligible === 0 || dates.length === 0) return null;
  return Math.ceil(eligible / (visitedEligible / dates.length));
}
