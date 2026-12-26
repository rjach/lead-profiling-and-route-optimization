import { assemblePlan } from "./assemble";
import { ceilingPoints } from "./ceiling";
import { OFFICE_NODE } from "./context";
import { allDays, createDraft, sumDays, type Draft } from "./draft";
import { preparePlan, type Prepared } from "./prepare";
import { INFEASIBLE, returnMinute } from "./schedule";
import type { PlanInput, PlanResult } from "./types";

const NONE = -1;

/**
 * The naive plan, for comparison: date by date and rep by rep, leave the
 * office and keep driving to the nearest unvisited lead that still fits.
 *
 * @returns A full plan. Its baseline totals repeat its own visits, points and km.
 */
export function buildBaselinePlan(input: PlanInput): PlanResult {
  const prepared = preparePlan(input);
  const draft = baselineDraft(prepared, input.reps.length);
  const reachableLeads = prepared.reachable.map((node) => prepared.ctx.leads[node - 1]);
  return assemblePlan(prepared, draft, input.reps, input.dates, {
    ceilingPoints: ceilingPoints(reachableLeads, input.reps.length, input.dates.length, input.rules),
    baseline: sumDays(prepared.ctx, draft, allDays(draft)),
  });
}

/** @returns The nearest-lead-first draft for already prepared leads */
export function baselineDraft(prepared: Prepared, repCount: number): Draft {
  const draft = createDraft(repCount, prepared.weekdays);
  const unvisited = new Set(prepared.reachable);
  prepared.weekdays.forEach((_, dateIndex) => {
    for (let rep = 0; rep < repCount; rep += 1) {
      fillNearestFirst(prepared, draft, draft.repDays[rep][dateIndex], unvisited);
    }
  });
  return draft;
}

function fillNearestFirst(prepared: Prepared, draft: Draft, day: number, unvisited: Set<number>): void {
  const { ctx } = prepared;
  const route = draft.routes[day];
  while (route.length < ctx.maxStops) {
    const from = route.length === 0 ? OFFICE_NODE : route[route.length - 1];
    let nearest = NONE;
    for (const node of unvisited) {
      const isNearer = nearest === NONE || ctx.km[from * ctx.size + node] < ctx.km[from * ctx.size + nearest];
      if (!isNearer) continue;
      if (returnMinute(ctx, draft.dayWeekday[day], route, node, route.length) === INFEASIBLE) continue;
      nearest = node;
    }
    if (nearest === NONE) return;
    route.push(nearest);
    unvisited.delete(nearest);
  }
}
