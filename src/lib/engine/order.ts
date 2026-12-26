import { OFFICE_NODE, type RouteContext } from "./context";
import { bestInsertion, INFEASIBLE, isShorterRoute, KM_EPSILON, returnMinute, routeKm } from "./schedule";

/** Up to this many stops every ordering is tried: 7! = 5040 routes. */
const EXHAUSTIVE_LIMIT = 7;

type Found = { order: number[] | null; km: number; back: number };

/**
 * @returns The feasible visiting order with the fewest km (ties: earliest
 *   return), or null when no order tried is feasible. Exact up to 7 stops,
 *   insertion plus 2-opt above that.
 */
export function bestNodeOrder(ctx: RouteContext, weekday: number, nodes: number[]): number[] | null {
  if (nodes.length > ctx.maxStops) return null;
  if (nodes.length <= EXHAUSTIVE_LIMIT) return exhaustiveOrder(ctx, weekday, nodes);
  return heuristicOrder(ctx, weekday, nodes);
}

function exhaustiveOrder(ctx: RouteContext, weekday: number, nodes: number[]): number[] | null {
  const found: Found = { order: null, km: Infinity, back: Infinity };
  const used = nodes.map(() => false);
  const prefix: number[] = [];
  const extend = (previous: number, clock: number, km: number): void => {
    // A longer prefix can never end as the shortest route.
    if (km > found.km + KM_EPSILON) return;
    if (prefix.length === nodes.length) return keepIfBetter(ctx, found, prefix, previous, clock, km);
    for (let index = 0; index < nodes.length; index += 1) {
      if (used[index]) continue;
      const node = nodes[index];
      const start = Math.max(clock + ctx.minutes[previous * ctx.size + node], ctx.opens[weekday][node]);
      if (start > ctx.lastStart[weekday][node]) continue;
      used[index] = true;
      prefix.push(node);
      extend(node, start + ctx.visitMinutes, km + ctx.km[previous * ctx.size + node]);
      prefix.pop();
      used[index] = false;
    }
  };
  extend(OFFICE_NODE, ctx.shiftStart, 0);
  return found.order;
}

function keepIfBetter(
  ctx: RouteContext,
  found: Found,
  order: number[],
  last: number,
  clock: number,
  km: number,
): void {
  const back = clock + ctx.minutes[last * ctx.size + OFFICE_NODE];
  const totalKm = km + ctx.km[last * ctx.size + OFFICE_NODE];
  if (back > ctx.shiftEnd) return;
  if (!isShorterRoute(totalKm, back, found.km, found.back)) return;
  found.order = [...order];
  found.km = totalKm;
  found.back = back;
}

function heuristicOrder(ctx: RouteContext, weekday: number, nodes: number[]): number[] | null {
  // The order handed in is a second starting point: when it is already
  // feasible the result can never be worse than it, or lose feasibility.
  const asGiven = returnMinute(ctx, weekday, nodes) === INFEASIBLE ? null : nodes;
  const starts = [insertionOrder(ctx, weekday, nodes), asGiven];
  const found: Found = { order: null, km: Infinity, back: Infinity };
  for (const start of starts) {
    if (start === null) continue;
    const order = twoOpt(ctx, weekday, start);
    const km = routeKm(ctx, order);
    const back = returnMinute(ctx, weekday, order);
    if (!isShorterRoute(km, back, found.km, found.back)) continue;
    found.order = order;
    found.km = km;
    found.back = back;
  }
  return found.order;
}

function insertionOrder(ctx: RouteContext, weekday: number, nodes: number[]): number[] | null {
  // Stops that close earliest go in first, while there is still room to put them early.
  const tightestFirst = [...nodes].sort(
    (a, b) => ctx.lastStart[weekday][a] - ctx.lastStart[weekday][b],
  );
  const order: number[] = [];
  for (const node of tightestFirst) {
    const insertion = bestInsertion(ctx, weekday, order, node);
    if (insertion === null) return null;
    order.splice(insertion.position, 0, node);
  }
  return order;
}

function twoOpt(ctx: RouteContext, weekday: number, start: number[]): number[] {
  let order = start;
  let km = routeKm(ctx, order);
  let back = returnMinute(ctx, weekday, order);
  for (let improved = true; improved; ) {
    improved = false;
    for (let from = 0; from < order.length - 1; from += 1) {
      for (let to = from + 1; to < order.length; to += 1) {
        const candidate = reversed(order, from, to);
        const candidateBack = returnMinute(ctx, weekday, candidate);
        if (candidateBack === INFEASIBLE) continue;
        const candidateKm = routeKm(ctx, candidate);
        if (!isShorterRoute(candidateKm, candidateBack, km, back)) continue;
        [order, km, back, improved] = [candidate, candidateKm, candidateBack, true];
      }
    }
  }
  return order;
}

function reversed(order: number[], from: number, to: number): number[] {
  return [...order.slice(0, from), ...order.slice(from, to + 1).reverse(), ...order.slice(to + 1)];
}
