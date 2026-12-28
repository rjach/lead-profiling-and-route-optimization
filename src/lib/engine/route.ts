import { weekdayIndex } from "./calendar";
import type { LatLng } from "@/lib/geo";
import { createRouteContext, OFFICE_NODE, type RouteContext, type TravelTable } from "./context";
import { bestNodeOrder } from "./order";
import { toClock } from "./time";
import type { PlanRules, ScoredLead, TimedRoute, TimedStop } from "./types";

export { travelKm, type GridSpot } from "./grid";

const KM_DECIMALS_FACTOR = 100;

/**
 * Put clock times on a route: office, the leads in the order given, office.
 *
 * @param date - The day of the route. Opening hours are read for its weekday.
 * @param ctx - From `createRouteContext`, built with every lead in the route
 * @returns Stops and totals, or null when the route has too many stops, a
 *   lead is closed, a visit would end after closing, or the shift ends first
 */
export function timeRoute(leadsInOrder: ScoredLead[], date: Date, ctx: RouteContext): TimedRoute | null {
  return timeNodes(ctx, weekdayIndex(date), toNodes(leadsInOrder, ctx));
}

/**
 * @returns The same leads in the feasible order with the fewest km (ties:
 *   earliest return), or null when no feasible order was found. Every order
 *   is tried up to 7 stops. Above that, insertion plus 2-opt.
 */
export function bestOrder(leads: ScoredLead[], date: Date, ctx: RouteContext): ScoredLead[] | null {
  const order = bestNodeOrder(ctx, weekdayIndex(date), toNodes(leads, ctx));
  return order === null ? null : order.map((node) => ctx.leads[node - 1]);
}

/**
 * One day's visits put in order and timed with measured travel, such as real roads or footpaths.
 *
 * @param leads - The day's leads, in the order the travel table lists them after the office
 * @returns The best feasible order with its times, else the order given timed on the measured
 *   travel, else null when even that does not fit the day
 */
export function routeOnMeasuredTravel(input: {
  leads: ScoredLead[];
  date: Date;
  office: LatLng;
  rules: PlanRules;
  travel: TravelTable;
}): TimedRoute | null {
  const { leads, date, office, rules, travel } = input;
  const ctx = createRouteContext({ leads, office, rules, travel });
  const ordered = bestOrder(leads, date, ctx);
  return timeRoute(ordered ?? leads, date, ctx);
}

/** @returns Stops and totals for nodes visited in order on a weekday, or null when infeasible */
export function timeNodes(ctx: RouteContext, weekday: number, nodes: number[]): TimedRoute | null {
  if (nodes.length > ctx.maxStops) return null;
  const stops: TimedStop[] = [];
  const sums = { km: 0, driveMinutes: 0, waitMinutes: 0, points: 0 };
  let clock = ctx.shiftStart;
  let previous = OFFICE_NODE;
  for (const node of nodes) {
    const leg = previous * ctx.size + node;
    const arrive = clock + ctx.minutes[leg];
    const start = Math.max(arrive, ctx.opens[weekday][node]);
    if (start > ctx.lastStart[weekday][node]) return null;
    clock = start + ctx.visitMinutes;
    stops.push(timedStop(ctx, node, stops.length + 1, { arrive, start, finish: clock, legKm: ctx.km[leg] }));
    sums.km += ctx.km[leg];
    sums.driveMinutes += ctx.minutes[leg];
    sums.waitMinutes += start - arrive;
    sums.points += ctx.points[node];
    previous = node;
  }
  const home = previous * ctx.size + OFFICE_NODE;
  const back = clock + ctx.minutes[home];
  if (back > ctx.shiftEnd) return null;
  const totals = {
    visits: stops.length,
    points: sums.points,
    km: roundKm(sums.km + ctx.km[home]),
    driveMinutes: sums.driveMinutes + ctx.minutes[home],
    waitMinutes: sums.waitMinutes,
    returnTime: toClock(back),
  };
  return { stops, totals };
}

/** @returns Km rounded to two decimals, so stored totals carry no float noise */
export function roundKm(km: number): number {
  return Math.round(km * KM_DECIMALS_FACTOR) / KM_DECIMALS_FACTOR;
}

function timedStop(
  ctx: RouteContext,
  node: number,
  order: number,
  at: { arrive: number; start: number; finish: number; legKm: number },
): TimedStop {
  return {
    leadId: ctx.leads[node - 1].id,
    order,
    arrive: toClock(at.arrive),
    start: toClock(at.start),
    finish: toClock(at.finish),
    waitMinutes: at.start - at.arrive,
    legKm: roundKm(at.legKm),
    points: ctx.points[node],
  };
}

function toNodes(leads: ScoredLead[], ctx: RouteContext): number[] {
  return leads.map((lead) => {
    const node = ctx.nodeOf.get(lead.id);
    if (node === undefined) {
      throw new Error(`Lead ${lead.id} (${lead.name}) is not in the route context. Build the context with every lead being routed.`);
    }
    return node;
  });
}
