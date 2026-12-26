import type { RouteContext } from "./context";
import { routeKm } from "./schedule";

/**
 * A plan being worked on, as node numbers. One day slot per rep and date:
 * slot = rep × dates + date index.
 */
export type Draft = {
  routes: number[][];
  dayRep: number[];
  dayDateIndex: number[];
  dayWeekday: number[];
  /** Day slots of each rep, earliest date first. */
  repDays: number[][];
};

/** @returns A draft with an empty route for every rep on every date */
export function createDraft(repCount: number, weekdays: number[]): Draft {
  const draft: Draft = { routes: [], dayRep: [], dayDateIndex: [], dayWeekday: [], repDays: [] };
  for (let rep = 0; rep < repCount; rep += 1) {
    draft.repDays.push([]);
    weekdays.forEach((weekday, dateIndex) => {
      draft.repDays[rep].push(draft.routes.length);
      draft.routes.push([]);
      draft.dayRep.push(rep);
      draft.dayDateIndex.push(dateIndex);
      draft.dayWeekday.push(weekday);
    });
  }
  return draft;
}

/**
 * @returns Visits, points and km summed over the given day slots, plus
 *   `delay`: points times days waited, the measure of strong leads seen late
 */
export function sumDays(ctx: RouteContext, draft: Draft, days: number[]) {
  const sum = { visits: 0, points: 0, km: 0, delay: 0 };
  for (const day of days) {
    const route = draft.routes[day];
    if (route.length === 0) continue;
    sum.visits += route.length;
    sum.km += routeKm(ctx, route);
    let dayPoints = 0;
    for (const node of route) dayPoints += ctx.points[node];
    sum.points += dayPoints;
    sum.delay += dayPoints * draft.dayDateIndex[day];
  }
  return sum;
}

/** @returns Every day slot of the draft */
export function allDays(draft: Draft): number[] {
  return draft.routes.map((_, day) => day);
}
