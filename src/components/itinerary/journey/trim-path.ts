import { distanceKm, type LatLng } from "@/lib/geo";

/** Within this of the path, the rep counts as on it. */
const ON_PATH_KM = 0.1;
/** How far ahead along the path a match may be, so a road that loops back near the rep is not taken as progress. */
const LOOKAHEAD_KM = 0.5;

/**
 * The way still ahead: the path from the point nearest the rep onwards, starting at the rep. Lets the
 * line shrink with every step without asking the directions service again.
 *
 * @param points - The path as it was fetched, starting where the rep was then
 * @param you - Where the rep is now
 * @returns The path from `you`. Unchanged apart from `you` in front when the rep has left the path.
 */
export function trimPathFrom(points: readonly LatLng[], you: LatLng): LatLng[] {
  if (points.length < 2) return [you, ...points];
  const reach = distanceKm(points[0], you) + LOOKAHEAD_KM;
  let best = -1;
  let bestKm = Infinity;
  let travelled = 0;
  for (let index = 0; index < points.length; index += 1) {
    if (index > 0) travelled += distanceKm(points[index - 1], points[index]);
    if (travelled > reach) break;
    const away = distanceKm(points[index], you);
    if (away < bestKm) {
      bestKm = away;
      best = index;
    }
  }
  if (best < 0 || bestKm > ON_PATH_KM) return [you, ...points];
  return [you, ...points.slice(best + 1)];
}
