import { readTravelMode } from "@/lib/config";
import { db } from "@/lib/db";
import { DEFAULT_PLAN_RULES } from "@/lib/engine/rules";
import type { TravelTable } from "@/lib/engine";
import { distanceKm } from "@/lib/geo";

import { isObjectId } from "../dates";
import type { JourneyPath, LatLngPoint, RoadPath, TravelMode } from "../types";

const OSRM_ROUTE_URL = "https://router.project-osrm.org/route/v1/driving";
/**
 * Walking directions. The OSRM demo server only drives, so walks go to the FOSSGIS foot server,
 * which speaks the same API. Both are free public servers: callers fall back to straight lines.
 */
const OSRM_FOOT_URL = "https://routing.openstreetmap.de/routed-foot/route/v1/foot";
const ROUTE_URL_BY_MODE: Record<TravelMode, string> = { drive: OSRM_ROUTE_URL, walk: OSRM_FOOT_URL };
const OSRM_TIMEOUT_MS = 6000;
const NO_PATH: RoadPath = { points: [], source: "straight" };
/** Closer to the office than this and the rep counts as back: about one building away. */
const AT_OFFICE_KM = 0.08;

/** Asks a directions service for the street path through the waypoints. Throws when it cannot answer. */
export type RoadRouter = (waypoints: LatLngPoint[]) => Promise<LatLngPoint[]>;

/** @returns The OSRM request for a drive through the waypoints in order */
export function osrmRouteUrl(waypoints: LatLngPoint[], base: string = OSRM_ROUTE_URL): string {
  // OSRM wants longitude first.
  const coordinates = waypoints.map((point) => `${point.lng},${point.lat}`).join(";");
  return `${base}/${coordinates}?overview=full&geometries=geojson`;
}

/**
 * @param body - The JSON OSRM answered with
 * @returns The path as points, or null when the answer holds no usable route
 */
export function parseOsrmRoute(body: unknown): LatLngPoint[] | null {
  const coordinates = (body as { routes?: { geometry?: { coordinates?: unknown } }[] } | null)?.routes?.[0]
    ?.geometry?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length < 2) return null;
  const points: LatLngPoint[] = [];
  for (const pair of coordinates) {
    if (!Array.isArray(pair) || typeof pair[0] !== "number" || typeof pair[1] !== "number") return null;
    points.push({ lat: pair[1], lng: pair[0] });
  }
  return points;
}

/**
 * Public OSRM servers: driving for riders, footpaths for walkers. Free, so they can be slow or
 * refuse: callers fall back to straight lines.
 */
export function osrmRouter(mode: TravelMode = "drive"): RoadRouter {
  return async (waypoints) => {
    const response = await fetch(osrmRouteUrl(waypoints, ROUTE_URL_BY_MODE[mode]), { signal: AbortSignal.timeout(OSRM_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`OSRM (${mode}) answered ${response.status} for a ${waypoints.length}-point route.`);
    const points = parseOsrmRoute(await response.json());
    if (!points) throw new Error(`OSRM (${mode}) returned no route for a ${waypoints.length}-point route.`);
    return points;
  };
}

/**
 * The path a rep takes on one route day: office, stops in order, office, by road for a riding plan
 * and on foot for a walking one.
 *
 * The street path is asked for once and stored on the route day. When the
 * directions service fails, the stops are joined with straight lines and
 * nothing is stored, so the next request tries again.
 *
 * @param workspaceId - The caller's team. A day of another team reads as missing.
 * @param router - The directions service, replaceable in tests. Defaults to the plan's way of travel.
 * @returns The path and whether it follows roads. Empty when the day has no stops or does not exist.
 */
export async function loadRoadPath(workspaceId: string, routeDayId: string, router?: RoadRouter): Promise<RoadPath> {
  if (!isObjectId(routeDayId)) return NO_PATH;
  const routeDay = await db.routeDay.findFirst({
    where: { id: routeDayId, workspaceId },
    include: { plan: { select: { office: true, travelMode: true } } },
  });
  if (!routeDay || routeDay.stops.length === 0) return NO_PATH;
  if (routeDay.roadPath.length > 0) return { points: routeDay.roadPath, source: "road" };

  const stops = [...routeDay.stops].sort((a, b) => a.order - b.order);
  const leads = await db.lead.findMany({
    where: { workspaceId, id: { in: stops.map((stop) => stop.leadId) } },
    select: { id: true, lat: true, lng: true },
  });
  const leadsById = new Map(leads.map((lead) => [lead.id, lead]));
  const office = { lat: routeDay.plan.office.lat, lng: routeDay.plan.office.lng };
  const visited = stops.flatMap((stop) => {
    const lead = leadsById.get(stop.leadId);
    return lead ? [{ lat: lead.lat, lng: lead.lng }] : [];
  });
  if (visited.length === 0) return NO_PATH;
  const waypoints = [office, ...visited, office];

  try {
    const points = await (router ?? osrmRouter(readTravelMode(routeDay.plan.travelMode)))(waypoints);
    await db.routeDay.update({ where: { id: routeDayId }, data: { roadPath: points } });
    return { points, source: "road" };
  } catch (error) {
    console.warn(`Road path for route day ${routeDayId} fell back to straight lines:`, error);
    return { points: waypoints, source: "straight" };
  }
}

/** One leg between two waypoints, as OSRM measured it. */
export type RoadLeg = { km: number; minutes: number };

/** Asks a directions service for the path and the drive between each pair of waypoints. */
export type LegRouter = (waypoints: LatLngPoint[]) => Promise<{ points: LatLngPoint[]; legs: RoadLeg[] }>;

const METRES_PER_KM = 1000;
const SECONDS_PER_MINUTE = 60;

/** @returns The drive of each leg, or null when the answer has no usable legs */
export function parseOsrmLegs(body: unknown): RoadLeg[] | null {
  const legs = (body as { routes?: { legs?: unknown }[] } | null)?.routes?.[0]?.legs;
  if (!Array.isArray(legs)) return null;
  const parsed: RoadLeg[] = [];
  for (const leg of legs) {
    const { distance, duration } = (leg ?? {}) as { distance?: unknown; duration?: unknown };
    if (typeof distance !== "number" || typeof duration !== "number") return null;
    parsed.push({ km: distance / METRES_PER_KM, minutes: Math.round(duration / SECONDS_PER_MINUTE) });
  }
  return parsed;
}

/** @returns A directions service for the way the rep travels, keeping each leg's time */
export function osrmLegRouter(mode: TravelMode = "drive"): LegRouter {
  return async (waypoints) => {
    const response = await fetch(osrmRouteUrl(waypoints, ROUTE_URL_BY_MODE[mode]), { signal: AbortSignal.timeout(OSRM_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`OSRM answered ${response.status} for a ${waypoints.length}-point journey.`);
  const body: unknown = await response.json();
  const points = parseOsrmRoute(body);
  const legs = parseOsrmLegs(body);
  if (!points || !legs || legs.length !== waypoints.length - 1) {
    throw new Error(`OSRM returned no usable journey for ${waypoints.length} points.`);
  }
  return { points, legs };
  };
}

/**
 * Minutes per straight-line km when the directions service cannot answer: the planner's own pace
 * for driving, about 5 km/h on foot.
 */
const FALLBACK_MINUTES_PER_KM: Record<TravelMode, number> = { drive: DEFAULT_PLAN_RULES.minutesPerKm, walk: 12 };

/**
 * The way from where the rep is now through the stops still open on a day, in plan order. Not
 * stored: it changes as the rep moves.
 *
 * @param workspaceId - The caller's team. A day of another team reads as missing.
 * @param from - The rep's current position
 * @param router - The directions service, replaceable in tests
 * @returns The path through the open stops and back to the office, with each leg's travel. Once
 *   every stop is done it is the way home; empty when the rep is back at the office.
 */
export async function loadJourneyPath(
  workspaceId: string,
  routeDayId: string,
  from: LatLngPoint,
  mode: TravelMode = "drive",
  router: LegRouter = osrmLegRouter(mode),
): Promise<JourneyPath> {
  const empty: JourneyPath = { points: [], source: "straight", legs: [], home: null };
  if (!isObjectId(routeDayId)) return empty;
  const routeDay = await db.routeDay.findFirst({
    where: { id: routeDayId, workspaceId },
    select: { stops: true, plan: { select: { office: true } } },
  });
  if (!routeDay) return empty;
  const office = { lat: routeDay.plan.office.lat, lng: routeDay.plan.office.lng };
  const open = routeDay.stops.filter((stop) => stop.status === "PLANNED").sort((a, b) => a.order - b.order);
  const leads = await db.lead.findMany({
    where: { workspaceId, id: { in: open.map((stop) => stop.leadId) } },
    select: { id: true, lat: true, lng: true },
  });
  const leadsById = new Map(leads.map((lead) => [lead.id, lead]));
  const targets = open.flatMap((stop) => {
    const lead = leadsById.get(stop.leadId);
    return lead ? [{ leadId: lead.id, lat: lead.lat, lng: lead.lng }] : [];
  });
  // Every day ends back at the office, so the way home is the last leg even once the stops are done.
  if (targets.length === 0 && distanceKm(from, office) < AT_OFFICE_KM) return empty;
  const waypoints = [from, ...targets.map(({ lat, lng }) => ({ lat, lng })), office];

  try {
    const { points, legs } = await router(waypoints);
    return {
      points,
      source: "road",
      legs: targets.map(({ leadId }, index) => ({ leadId, ...legs[index] })),
      home: legs[legs.length - 1],
    };
  } catch (error) {
    console.warn(`Journey path for route day ${routeDayId} fell back to straight lines:`, error);
    const straight = waypoints.slice(1).map((point, index) => {
      const km = distanceKm(waypoints[index], point);
      return { km, minutes: Math.round(km * FALLBACK_MINUTES_PER_KM[mode]) };
    });
    const legs = targets.map(({ leadId }, index) => ({ leadId, ...straight[index] }));
    return { points: waypoints, source: "straight", legs, home: straight[straight.length - 1] };
  }
}

/** Asks a directions service for the travel between every pair of places. Throws when it cannot answer. */
export type TableRouter = (places: LatLngPoint[]) => Promise<TravelTable>;

/** @returns The OSRM table request for every pair of places, by the way the reps travel */
export function osrmTableUrl(places: LatLngPoint[], mode: TravelMode): string {
  const coordinates = places.map((point) => `${point.lng},${point.lat}`).join(";");
  return `${ROUTE_URL_BY_MODE[mode].replace("/route/v1/", "/table/v1/")}/${coordinates}?annotations=duration,distance`;
}

/**
 * @param body - The JSON OSRM's table service answered with
 * @returns Km and minutes between every pair, or null when a pair has no answer
 */
export function parseOsrmTable(body: unknown, size: number): TravelTable | null {
  const { durations, distances } = (body ?? {}) as { durations?: unknown; distances?: unknown };
  const read = (rows: unknown, scale: number): number[][] | null => {
    if (!Array.isArray(rows) || rows.length !== size) return null;
    const table: number[][] = [];
    for (const row of rows) {
      if (!Array.isArray(row) || row.length !== size || !row.every((cell) => typeof cell === "number")) return null;
      table.push((row as number[]).map((cell) => cell / scale));
    }
    return table;
  };
  const minutes = read(durations, SECONDS_PER_MINUTE);
  const km = read(distances, METRES_PER_KM);
  return minutes && km ? { km, minutes } : null;
}

/** OSRM's table service for the way the reps travel. Same public servers as the directions. */
export function osrmTableRouter(mode: TravelMode): TableRouter {
  return async (places) => {
    const response = await fetch(osrmTableUrl(places, mode), { signal: AbortSignal.timeout(OSRM_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`OSRM table (${mode}) answered ${response.status} for ${places.length} places.`);
    const table = parseOsrmTable(await response.json(), places.length);
    if (!table) throw new Error(`OSRM table (${mode}) left a pair of ${places.length} places unanswered.`);
    return table;
  };
}
