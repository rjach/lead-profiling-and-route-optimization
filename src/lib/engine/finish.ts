import type { RouteContext } from "./context";
import type { Draft } from "./draft";
import { bestNodeOrder } from "./order";
import { placeOverflow, upgradeWeakStops } from "./overflow";
import { INFEASIBLE, returnMinute } from "./schedule";

/**
 * The closing steps after the search: best visiting order per day, leftover
 * leads offered to any rep, strongest days moved to the front.
 * Changes the draft in place.
 *
 * @param unplaced - Nodes the search could not fit in their own territory
 */
export function finishDraft(ctx: RouteContext, draft: Draft, unplaced: number[]): void {
  // Ordering first shortens routes, which can open room for the overflow.
  reorderEveryDay(ctx, draft);
  const stillUnplaced = placeOverflow(ctx, draft, unplaced);
  upgradeWeakStops(ctx, draft, stillUnplaced);
  frontLoadStrongDays(ctx, draft);
  reorderEveryDay(ctx, draft);
}

function reorderEveryDay(ctx: RouteContext, draft: Draft): void {
  draft.routes.forEach((route, day) => {
    if (route.length < 2) return;
    draft.routes[day] = bestNodeOrder(ctx, draft.dayWeekday[day], route) ?? route;
  });
}

/**
 * Within each rep's horizon, swap whole days so the days worth the most
 * points come first. The km do not change, and the best leads are seen
 * sooner. A swap is skipped when opening hours on the other weekday forbid it.
 */
function frontLoadStrongDays(ctx: RouteContext, draft: Draft): void {
  for (const days of draft.repDays) {
    for (let early = 0; early < days.length; early += 1) {
      let strongest = early;
      for (let late = early + 1; late < days.length; late += 1) {
        const isStronger = dayPoints(ctx, draft, days[late]) > dayPoints(ctx, draft, days[strongest]);
        if (isStronger && canSwap(ctx, draft, days[early], days[late])) strongest = late;
      }
      const [a, b] = [days[early], days[strongest]];
      [draft.routes[a], draft.routes[b]] = [draft.routes[b], draft.routes[a]];
    }
  }
}

function canSwap(ctx: RouteContext, draft: Draft, dayA: number, dayB: number): boolean {
  return (
    returnMinute(ctx, draft.dayWeekday[dayA], draft.routes[dayB]) !== INFEASIBLE &&
    returnMinute(ctx, draft.dayWeekday[dayB], draft.routes[dayA]) !== INFEASIBLE
  );
}

function dayPoints(ctx: RouteContext, draft: Draft, day: number): number {
  return draft.routes[day].reduce((sum, node) => sum + ctx.points[node], 0);
}
