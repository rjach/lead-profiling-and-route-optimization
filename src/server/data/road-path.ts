import { db } from "@/lib/db";

import { isObjectId } from "../dates";
import type { LatLngPoint, RoadPath } from "../types";

const OSRM_ROUTE_URL = "https://router.project-osrm.org/route/v1/driving";
const OSRM_TIMEOUT_MS = 6000;
const NO_PATH: RoadPath = { points: [], source: "straight" };

/** Asks a directions service for the street path through the waypoints. Throws when it cannot answer. */
export type RoadRouter = (waypoints: LatLngPoint[]) => Promise<LatLngPoint[]>;

/** @returns The OSRM request for a drive through the waypoints in order */
export function osrmRouteUrl(waypoints: LatLngPoint[]): string {
  // OSRM wants longitude first.
  const coordinates = waypoints.map((point) => `${point.lng},${point.lat}`).join(";");
  return `${OSRM_ROUTE_URL}/${coordinates}?overview=full&geometries=geojson`;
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

/** The public OSRM demo server. Free, so it can be slow or refuse: callers fall back to straight lines. */
export const osrmRouter: RoadRouter = async (waypoints) => {
  const response = await fetch(osrmRouteUrl(waypoints), { signal: AbortSignal.timeout(OSRM_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`OSRM answered ${response.status} for a ${waypoints.length}-point route.`);
  const points = parseOsrmRoute(await response.json());
  if (!points) throw new Error(`OSRM returned no route for a ${waypoints.length}-point route.`);
  return points;
};

/**
 * The path a rep drives on one route day: office, stops in order, office.
 *
 * The street path is asked for once and stored on the route day. When the
 * directions service fails, the stops are joined with straight lines and
 * nothing is stored, so the next request tries again.
 *
 * @param router - The directions service, replaceable in tests
 * @returns The path and whether it follows roads. Empty when the day has no stops or does not exist.
 */
export async function loadRoadPath(routeDayId: string, router: RoadRouter = osrmRouter): Promise<RoadPath> {
  if (!isObjectId(routeDayId)) return NO_PATH;
  const routeDay = await db.routeDay.findUnique({
    where: { id: routeDayId },
    include: { plan: { select: { office: true } } },
  });
  if (!routeDay || routeDay.stops.length === 0) return NO_PATH;
  if (routeDay.roadPath.length > 0) return { points: routeDay.roadPath, source: "road" };

  const stops = [...routeDay.stops].sort((a, b) => a.order - b.order);
  const leads = await db.lead.findMany({
    where: { id: { in: stops.map((stop) => stop.leadId) } },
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
    const points = await router(waypoints);
    await db.routeDay.update({ where: { id: routeDayId }, data: { roadPath: points } });
    return { points, source: "road" };
  } catch (error) {
    console.warn(`Road path for route day ${routeDayId} fell back to straight lines:`, error);
    return { points: waypoints, source: "straight" };
  }
}
