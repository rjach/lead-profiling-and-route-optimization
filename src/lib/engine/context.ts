import { offsetKm, type LatLng } from "@/lib/geo";
import { WEEKDAYS } from "@/lib/leads/opening-hours";
import { travelKm } from "./grid";
import { toMinutes } from "./time";
import type { PlanRules, ScoredLead } from "./types";

/** Marks a weekday on which a lead cannot be visited. Below every real start time. */
const CLOSED = -1;
/** Node number of the office in every table. Leads are numbered from 1. */
export const OFFICE_NODE = 0;
// Guards against 14.999999 km-minutes rounding up to a 16th minute.
const ROUNDING_SLACK = 1e-9;

/**
 * Everything route timing needs, worked out once per plan so the search
 * never recomputes an offset, a distance or an opening window.
 */
export type RouteContext = {
  rules: PlanRules;
  shiftStart: number;
  shiftEnd: number;
  visitMinutes: number;
  maxStops: number;
  /** Office plus leads. Tables are indexed by node: 0 is the office, lead i is node i + 1. */
  size: number;
  leads: ScoredLead[];
  nodeOf: Map<string, number>;
  points: number[];
  /** Grid km between nodes, at [from * size + to]. */
  km: Float64Array;
  /** Travel minutes between nodes, rounded up to whole minutes. */
  minutes: Float64Array;
  /** Per weekday (0 = Monday), per node: earliest minute a visit can start. */
  opens: Float64Array[];
  /** Per weekday, per node: latest minute a visit can start. Negative when closed. */
  lastStart: Float64Array[];
};

/**
 * Real travel between every pair of places, measured by a directions service. Row and column 0
 * are the office; row i is the lead at index i - 1 of the leads given with it.
 */
export type TravelTable = { km: readonly (readonly number[])[]; minutes: readonly (readonly number[])[] };

/**
 * @param input.leads - The leads routes may contain
 * @param input.travel - Measured travel to use instead of the grid estimate. Must be square, one
 *   row per place: the office, then each lead in the order given.
 * @returns Distance, travel-time and opening-window tables for those leads
 */
export function createRouteContext(input: {
  leads: ScoredLead[];
  office: LatLng;
  rules: PlanRules;
  travel?: TravelTable;
}): RouteContext {
  const { leads, office, rules, travel } = input;
  const shiftStart = toMinutes(rules.shiftStart);
  const shiftEnd = toMinutes(rules.shiftEnd);
  const size = leads.length + 1;
  const tables = travel ? measuredTables(travel, size) : distanceTables(leads, office, rules.minutesPerKm);
  const windows = WEEKDAYS.map((_, weekday) => windowsOn(weekday, leads, shiftStart, shiftEnd, rules));
  return {
    rules,
    shiftStart,
    shiftEnd,
    visitMinutes: rules.visitMinutes,
    maxStops: rules.maxStopsPerDay,
    size,
    leads,
    nodeOf: new Map(leads.map((lead, index) => [lead.id, index + 1])),
    points: [0, ...leads.map((lead) => lead.score.points)],
    ...tables,
    opens: windows.map((window) => window.opens),
    lastStart: windows.map((window) => window.lastStart),
  };
}

function distanceTables(leads: ScoredLead[], office: LatLng, minutesPerKm: number) {
  const spots = [{ eastKm: 0, northKm: 0 }, ...leads.map((lead) => offsetKm(office, lead))];
  const size = spots.length;
  const km = new Float64Array(size * size);
  const minutes = new Float64Array(size * size);
  for (let from = 0; from < size; from += 1) {
    for (let to = 0; to < size; to += 1) {
      const legKm = travelKm(spots[from], spots[to]);
      km[from * size + to] = legKm;
      // Whole minutes, rounded up, so printed clock times are exact and never optimistic.
      minutes[from * size + to] = Math.ceil(legKm * minutesPerKm - ROUNDING_SLACK);
    }
  }
  return { km, minutes };
}

function measuredTables(travel: TravelTable, size: number) {
  if (travel.km.length !== size || travel.minutes.length !== size) {
    throw new Error(`A travel table for ${size} places has ${travel.km.length} rows of km and ${travel.minutes.length} of minutes.`);
  }
  const km = new Float64Array(size * size);
  const minutes = new Float64Array(size * size);
  for (let from = 0; from < size; from += 1) {
    for (let to = 0; to < size; to += 1) {
      km[from * size + to] = travel.km[from][to];
      minutes[from * size + to] = Math.ceil(travel.minutes[from][to] - ROUNDING_SLACK);
    }
  }
  return { km, minutes };
}

function windowsOn(
  weekday: number,
  leads: ScoredLead[],
  shiftStart: number,
  shiftEnd: number,
  rules: PlanRules,
) {
  const opens = new Float64Array(leads.length + 1).fill(shiftStart);
  const lastStart = new Float64Array(leads.length + 1).fill(shiftEnd - rules.visitMinutes);
  leads.forEach((lead, index) => {
    // Unknown hours: assume open for the whole shift, which the fill above already says.
    if (lead.openingHours === null) return;
    const hours = lead.openingHours[WEEKDAYS[weekday]];
    if (!hours) {
      lastStart[index + 1] = CLOSED;
      return;
    }
    opens[index + 1] = Math.max(shiftStart, toMinutes(hours.opens));
    lastStart[index + 1] = Math.min(shiftEnd, toMinutes(hours.closes)) - rules.visitMinutes;
  });
  return { opens, lastStart };
}
