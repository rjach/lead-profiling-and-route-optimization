import { allDays, sumDays, type Draft } from "./draft";
import type { Prepared } from "./prepare";
import { roundKm, timeNodes } from "./route";
import { toClock } from "./time";
import type { BacklogEntry, EngineRep, PlanResult, RouteDayResult } from "./types";

export type Comparison = {
  ceilingPoints: number;
  baseline: { visits: number; points: number; km: number };
};

/**
 * Turn a finished draft into the plan the server saves.
 *
 * @returns A route day for every rep on every date (empty when the rep has
 *   nothing), the backlog with unplaced leads marked HORIZON_FULL, and totals
 */
export function assemblePlan(
  prepared: Prepared,
  draft: Draft,
  reps: EngineRep[],
  dates: Date[],
  comparison: Comparison,
): PlanResult {
  const { ctx } = prepared;
  const routeDays: RouteDayResult[] = [];
  dates.forEach((date, dateIndex) => {
    reps.forEach((rep, repIndex) => {
      const day = draft.repDays[repIndex][dateIndex];
      routeDays.push({ repId: rep.id, date, ...timedDay(prepared, draft, day) });
    });
  });
  const sums = sumDays(ctx, draft, allDays(draft));
  return {
    routeDays,
    backlog: [...prepared.backlog, ...horizonFull(prepared, draft)],
    totals: {
      visits: sums.visits,
      points: sums.points,
      km: roundKm(sums.km),
      ceilingPoints: comparison.ceilingPoints,
      baselineVisits: comparison.baseline.visits,
      baselinePoints: comparison.baseline.points,
      baselineKm: roundKm(comparison.baseline.km),
    },
  };
}

function timedDay(prepared: Prepared, draft: Draft, day: number) {
  const { ctx } = prepared;
  if (draft.routes[day].length === 0) {
    const totals = { visits: 0, points: 0, km: 0, driveMinutes: 0, waitMinutes: 0, returnTime: toClock(ctx.shiftStart) };
    return { stops: [], totals };
  }
  const timed = timeNodes(ctx, draft.dayWeekday[day], draft.routes[day]);
  if (timed === null) {
    // Every step only makes feasible moves, so this means a bug in the search.
    throw new Error(`Planner produced an infeasible route for day slot ${day}: nodes ${draft.routes[day].join(", ")}`);
  }
  return timed;
}

function horizonFull(prepared: Prepared, draft: Draft): BacklogEntry[] {
  const placed = new Set(draft.routes.flat());
  return prepared.reachable
    .filter((node) => !placed.has(node))
    .map((node) => ({ leadId: prepared.ctx.leads[node - 1].id, reason: "HORIZON_FULL" as const }));
}
