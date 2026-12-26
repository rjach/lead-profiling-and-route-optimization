import type { LatLng } from "@/lib/geo";
import { buildPlan } from "./planner";
import { isWorthVisiting, withScore } from "./scoring";
import type { EngineLead, PlanRules } from "./types";

const DEFAULT_MAX_REPS = 6;
const DEFAULT_TIME_BUDGET_MS_PER_RUN = 400;
// Low enough to finish inside the per-run budget, so the curve is repeatable.
const MAX_ITERATIONS_PER_RUN = 2000;
const PERCENT = 100;

export type RepCurvePoint = {
  reps: number;
  visits: number;
  points: number;
  /** Visited eligible leads as a percentage of all HIGH and MEDIUM leads. */
  coveragePercent: number;
};

/**
 * What each extra rep buys: the plan is rebuilt for 1, 2, ... maxReps reps.
 *
 * @returns One entry per team size with visits, points and coverage
 */
export function repCountCurve(input: {
  leads: EngineLead[];
  dates: Date[];
  office: LatLng;
  rules: PlanRules;
  maxReps?: number;
  timeBudgetMsPerRun?: number;
}): RepCurvePoint[] {
  const { maxReps = DEFAULT_MAX_REPS, timeBudgetMsPerRun = DEFAULT_TIME_BUDGET_MS_PER_RUN } = input;
  const eligibleCount = input.leads.map(withScore).filter(isWorthVisiting).length;
  const curve: RepCurvePoint[] = [];
  for (let reps = 1; reps <= maxReps; reps += 1) {
    const team = Array.from({ length: reps }, (_, index) => ({ id: `rep-${index + 1}` }));
    const { totals } = buildPlan({
      leads: input.leads,
      dates: input.dates,
      office: input.office,
      rules: input.rules,
      reps: team,
      timeBudgetMs: timeBudgetMsPerRun,
      maxIterations: MAX_ITERATIONS_PER_RUN,
    });
    const coveragePercent = eligibleCount === 0 ? 0 : (totals.visits / eligibleCount) * PERCENT;
    curve.push({ reps, visits: totals.visits, points: totals.points, coveragePercent });
  }
  return curve;
}
