import type { MapPoint } from "./types";

const METRES_PER_DEGREE_LAT = 110_540;
const METRES_PER_DEGREE_LNG_AT_EQUATOR = 111_320;
const RADIANS_PER_DEGREE = Math.PI / 180;
/**
 * A street path ends each leg at the door of the stop, give or take the snap to the road. Points this
 * much further than the closest one still count as the stop, so the first pass by it wins over a
 * later pass along the same street.
 */
const STOP_TOLERANCE_M = 15;

/** Close enough for the few hundred metres between stops: flat ground, no curvature. */
function metresBetween(a: MapPoint, b: MapPoint): number {
  const dx = (a.lng - b.lng) * METRES_PER_DEGREE_LNG_AT_EQUATOR * Math.cos(a.lat * RADIANS_PER_DEGREE);
  const dy = (a.lat - b.lat) * METRES_PER_DEGREE_LAT;
  return Math.hypot(dx, dy);
}

/** @returns The index of the first point from `from` on that is about as close to `stop` as any */
function arrivalIndex(points: readonly MapPoint[], stop: MapPoint, from: number): number {
  let closest = Number.POSITIVE_INFINITY;
  for (let index = from; index < points.length; index += 1) closest = Math.min(closest, metresBetween(points[index], stop));
  for (let index = from; index < points.length; index += 1) {
    if (metresBetween(points[index], stop) <= closest + STOP_TOLERANCE_M) return index;
  }
  return points.length - 1;
}

/**
 * Cuts a day's path, office to office through every stop, into one leg per drive: office to stop 1,
 * stop 1 to stop 2, and so on, then the last stop back to the office.
 *
 * @param points - The whole path in travel order, by street or as straight lines
 * @param stops - The stops in visiting order
 * @returns `stops.length + 1` legs, each at least two points, joined end to start
 */
export function splitAtStops(points: readonly MapPoint[], stops: readonly MapPoint[]): MapPoint[][] {
  if (points.length === 0) return [];
  const legs: MapPoint[][] = [];
  let start = 0;
  for (const stop of stops) {
    const end = arrivalIndex(points, stop, start);
    legs.push(atLeastTwo(points.slice(start, end + 1)));
    start = end;
  }
  legs.push(atLeastTwo(points.slice(start)));
  return legs;
}

/** A leg between two stops at one spot is still a line, so it can carry an arrow and be drawn. */
function atLeastTwo(leg: MapPoint[]): MapPoint[] {
  return leg.length >= 2 ? leg : [leg[0], leg[0]];
}
