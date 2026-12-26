import type { RouteContext } from "./context";
import type { Draft } from "./draft";
import { bestInsertion, INFEASIBLE, returnMinute, routeKm, type Insertion } from "./schedule";

type Upgrade = { day: number; index: number; gain: number; addedKm: number };

/**
 * Territories are a starting point, not a wall: a lead its own rep has no
 * room for is offered to every rep's days, strongest lead first.
 *
 * @returns The nodes that still fit nowhere
 */
export function placeOverflow(ctx: RouteContext, draft: Draft, unplaced: number[]): number[] {
  const stillUnplaced: number[] = [];
  for (const node of strongestFirst(ctx, unplaced)) {
    let target: { day: number; insertion: Insertion } | null = null;
    for (let day = 0; day < draft.routes.length; day += 1) {
      const insertion = bestInsertion(ctx, draft.dayWeekday[day], draft.routes[day], node);
      if (insertion === null) continue;
      if (target === null || isBetterTarget(draft, day, insertion, target)) target = { day, insertion };
    }
    if (target === null) stillUnplaced.push(node);
    else draft.routes[target.day].splice(target.insertion.position, 0, node);
  }
  return stillUnplaced;
}

/**
 * When every day is full, a left-out lead takes the place of a weaker lead
 * in any rep's route, so no stop is held by a lead worth less than one
 * waiting in another territory.
 */
export function upgradeWeakStops(ctx: RouteContext, draft: Draft, unplaced: number[]): void {
  for (const node of strongestFirst(ctx, unplaced)) {
    const upgrade = bestUpgrade(ctx, draft, node);
    if (upgrade !== null) draft.routes[upgrade.day][upgrade.index] = node;
  }
}

function bestUpgrade(ctx: RouteContext, draft: Draft, node: number): Upgrade | null {
  let best: Upgrade | null = null;
  draft.routes.forEach((route, day) => {
    const kmBefore = routeKm(ctx, route);
    route.forEach((placed, index) => {
      const gain = ctx.points[node] - ctx.points[placed];
      if (gain <= 0 || (best !== null && gain < best.gain)) return;
      const swapped = route.map((other, at) => (at === index ? node : other));
      if (returnMinute(ctx, draft.dayWeekday[day], swapped) === INFEASIBLE) return;
      const addedKm = routeKm(ctx, swapped) - kmBefore;
      if (best !== null && gain === best.gain && addedKm >= best.addedKm) return;
      best = { day, index, gain, addedKm };
    });
  });
  return best;
}

function isBetterTarget(
  draft: Draft,
  day: number,
  insertion: Insertion,
  current: { day: number; insertion: Insertion },
): boolean {
  if (insertion.addedKm !== current.insertion.addedKm) return insertion.addedKm < current.insertion.addedKm;
  return draft.dayDateIndex[day] < draft.dayDateIndex[current.day];
}

function strongestFirst(ctx: RouteContext, nodes: number[]): number[] {
  return [...nodes].sort((a, b) => ctx.points[b] - ctx.points[a] || a - b);
}
