import type { MapCell } from "@/lib/geo";

const TEXT_SEARCH_URL = "https://places.googleapis.com/v1/places:searchText";
const REQUEST_TIMEOUT_MS = 30_000;
const RETRYABLE_STATUS_CODES = new Set([429, 500, 503]);
const RETRY_WAITS_MS = [2_000, 4_000];

/** Google returns at most this many places for one search call. */
export const PLACES_PAGE_SIZE = 20;

// Hours, phone and rating fields put each call in Google's Enterprise price tier.
const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.primaryType",
  "places.types",
  "places.businessStatus",
  "places.googleMapsUri",
  "places.regularOpeningHours",
  "places.nationalPhoneNumber",
  "places.websiteUri",
  "places.rating",
  "places.userRatingCount",
].join(",");

export type OpeningPoint = { day?: number; hour?: number; minute?: number };
export type OpeningPeriod = { open: OpeningPoint; close?: OpeningPoint };

/** The fields we read from a Places API (New) record. */
export type GooglePlace = {
  id: string;
  location: { latitude: number; longitude: number };
  displayName?: { text?: string };
  formattedAddress?: string;
  primaryType?: string;
  types?: string[];
  businessStatus?: string;
  googleMapsUri?: string;
  regularOpeningHours?: { periods?: OpeningPeriod[] };
  nationalPhoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
};

export class PlacesApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlacesApiError";
  }
}

export interface PlacesClient {
  /**
   * Search for businesses inside a map cell.
   *
   * @param query - The text to search for, such as "packaging supplier"
   * @param cell - Only places inside this rectangle are returned
   * @returns Up to PLACES_PAGE_SIZE places, most relevant first
   * @throws PlacesApiError when Google cannot be reached or refuses the request
   */
  searchText(query: string, cell: MapCell): Promise<GooglePlace[]>;
}

/** True when a value has the two fields every place needs: an ID and a location. */
export function isGooglePlace(value: unknown): value is GooglePlace {
  if (typeof value !== "object" || value === null) return false;
  const place = value as { id?: unknown; location?: { latitude?: unknown; longitude?: unknown } };
  return (
    typeof place.id === "string" &&
    typeof place.location?.latitude === "number" &&
    typeof place.location?.longitude === "number"
  );
}

export function createGooglePlacesClient(apiKey: string): PlacesClient {
  return {
    async searchText(query, cell) {
      const body = {
        textQuery: query,
        pageSize: PLACES_PAGE_SIZE,
        languageCode: "en",
        locationRestriction: {
          rectangle: {
            low: { latitude: cell.south, longitude: cell.west },
            high: { latitude: cell.north, longitude: cell.east },
          },
        },
      };
      const response = await postWithRetry(apiKey, body, query);
      const payload = (await response.json()) as { places?: unknown[] };
      return (payload.places ?? []).filter(isGooglePlace);
    },
  };
}

async function postWithRetry(apiKey: string, body: object, query: string): Promise<Response> {
  for (const waitMs of [...RETRY_WAITS_MS, null]) {
    const response = await post(apiKey, body, query);
    if (response.ok) return response;
    if (waitMs !== null && RETRYABLE_STATUS_CODES.has(response.status)) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      continue;
    }
    throw new PlacesApiError(
      `Text search "${query}" failed with HTTP ${response.status}: ${await errorMessage(response)}`,
    );
  }
  throw new PlacesApiError(`Text search "${query}" failed after retries.`);
}

async function post(apiKey: string, body: object, query: string): Promise<Response> {
  try {
    return await fetch(TEXT_SEARCH_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": FIELD_MASK,
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new PlacesApiError(`Text search "${query}" could not reach Google: ${reason}`);
  }
}

async function errorMessage(response: Response): Promise<string> {
  const text = await response.text();
  try {
    const parsed = JSON.parse(text) as { error?: { message?: string } };
    return parsed.error?.message ?? text.slice(0, 300);
  } catch {
    return text.slice(0, 300);
  }
}
