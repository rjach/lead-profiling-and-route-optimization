import { distanceKm, squareAround, type LatLng } from "@/lib/geo";

import { findCategory } from "./catalog";
import { PLACES_PAGE_SIZE, PlacesApiError } from "./google-places";

const TEXT_SEARCH_URL = "https://places.googleapis.com/v1/places:searchText";
const REQUEST_TIMEOUT_MS = 15_000;
// Ids and positions only, so a check costs far less than a real lead search.
const FIELD_MASK = "places.id,places.location";

/** How many businesses Google lists for one business type near the office. */
export type AreaCount = { count: number; /** True when Google had more than one page, so the real number is higher. */ capped: boolean };

/**
 * Asks Google Maps how many businesses of each type of a product line exist within the radius, so the
 * admin sees which business types will actually produce leads before choosing.
 *
 * @param apiKey - Google Places key
 * @param categoryId - A selectable category id; unknown ids return no counts
 * @param center - The office
 * @param radiusKm - The search radius
 * @returns Counts keyed by the business type's search label. A type Google could not answer is left out.
 */
export async function countBusinessesNear(
  apiKey: string,
  categoryId: string,
  center: LatLng,
  radiusKm: number,
): Promise<Record<string, AreaCount>> {
  const category = findCategory(categoryId);
  if (!category?.selectable) return {};
  const box = squareAround(center, radiusKm);
  const entries = await Promise.all(
    category.targets.map(async (target) => {
      try {
        return [target.label, await countOne(apiKey, target.query, box, center, radiusKm)] as const;
      } catch (error) {
        console.error(`Area check for "${target.label}" failed:`, error);
        return null;
      }
    }),
  );
  return Object.fromEntries(entries.filter((entry) => entry !== null));
}

async function countOne(
  apiKey: string,
  query: string,
  box: ReturnType<typeof squareAround>,
  center: LatLng,
  radiusKm: number,
): Promise<AreaCount> {
  const response = await fetch(TEXT_SEARCH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": FIELD_MASK },
    body: JSON.stringify({
      textQuery: query,
      pageSize: PLACES_PAGE_SIZE,
      languageCode: "en",
      locationRestriction: {
        rectangle: { low: { latitude: box.south, longitude: box.west }, high: { latitude: box.north, longitude: box.east } },
      },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new PlacesApiError(`Area check "${query}" failed with HTTP ${response.status}.`);
  const payload = (await response.json()) as { places?: { location?: { latitude?: number; longitude?: number } }[] };
  const places = payload.places ?? [];
  // The box is a square, so drop the corners that fall outside the circle the admin chose.
  const inside = places.filter((place) => {
    const { latitude, longitude } = place.location ?? {};
    return typeof latitude === "number" && typeof longitude === "number" && distanceKm(center, { lat: latitude, lng: longitude }) <= radiusKm;
  });
  return { count: inside.length, capped: places.length >= PLACES_PAGE_SIZE };
}
