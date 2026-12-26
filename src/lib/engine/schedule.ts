import { OFFICE_NODE, type RouteContext } from "./context";

/** Returned by `returnMinute` when the route breaks a rule. */
export const INFEASIBLE = -1;
const NO_EXTRA = -1;
/** Differences smaller than this are float noise, not a shorter route. */
export const KM_EPSILON = 1e-9;

export type Insertion = { position: number; addedKm: number };

/**
 * Walk a route on one weekday, optionally with one extra node slotted in,
 * without building the new array. This is the search's inner loop.
 *
 * @param extra - Node to try inserting, at index `at` of the new route
 * @returns The minute the rep is back at the office, or INFEASIBLE when a
 *   stop is closed, a visit would run past closing, or the shift ends first
 */
export function returnMinute(
  ctx: RouteContext,
  weekday: number,
  nodes: number[],
  extra: number = NO_EXTRA,
  at: number = NO_EXTRA,
): number {
  const { size, minutes, visitMinutes } = ctx;
  const opens = ctx.opens[weekday];
  const lastStart = ctx.lastStart[weekday];
  const count = extra === NO_EXTRA ? nodes.length : nodes.length + 1;
  let clock = ctx.shiftStart;
  let previous = OFFICE_NODE;
  for (let index = 0; index < count; index += 1) {
    const node = extra === NO_EXTRA || index < at ? nodes[index] : index === at ? extra : nodes[index - 1];
    clock += minutes[previous * size + node];
    if (clock < opens[node]) clock = opens[node];
    if (clock > lastStart[node]) return INFEASIBLE;
    clock += visitMinutes;
    previous = node;
  }
  clock += minutes[previous * size + OFFICE_NODE];
  return clock <= ctx.shiftEnd ? clock : INFEASIBLE;
}

/** @returns Km for office, the nodes in order, and back to the office */
export function routeKm(ctx: RouteContext, nodes: number[]): number {
  let total = 0;
  let previous = OFFICE_NODE;
  for (const node of nodes) {
    total += ctx.km[previous * ctx.size + node];
    previous = node;
  }
  return total + ctx.km[previous * ctx.size + OFFICE_NODE];
}

/**
 * @returns The feasible position that adds the fewest km to the route, or
 *   null when the day is full or the node fits nowhere
 */
export function bestInsertion(
  ctx: RouteContext,
  weekday: number,
  nodes: number[],
  node: number,
): Insertion | null {
  if (nodes.length >= ctx.maxStops) return null;
  if (ctx.lastStart[weekday][node] < 0) return null;
  const { km, size } = ctx;
  let best: Insertion | null = null;
  for (let position = 0; position <= nodes.length; position += 1) {
    const before = position === 0 ? OFFICE_NODE : nodes[position - 1];
    const after = position === nodes.length ? OFFICE_NODE : nodes[position];
    const addedKm = km[before * size + node] + km[node * size + after] - km[before * size + after];
    // Distance is the cheap test, so it runs before the timing walk.
    if (best !== null && addedKm >= best.addedKm) continue;
    if (returnMinute(ctx, weekday, nodes, node, position) === INFEASIBLE) continue;
    best = { position, addedKm };
  }
  return best;
}

/** @returns True when a route of (km, return minute) beats another: shorter, or as short and back earlier */
export function isShorterRoute(km: number, back: number, otherKm: number, otherBack: number): boolean {
  if (km < otherKm - KM_EPSILON) return true;
  return km <= otherKm + KM_EPSILON && back < otherBack;
}
