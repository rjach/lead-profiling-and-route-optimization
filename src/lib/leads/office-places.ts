import { PlacesApiError } from "./google-places";

const AUTOCOMPLETE_URL = "https://places.googleapis.com/v1/places:autocomplete";
const DETAILS_URL = "https://places.googleapis.com/v1/places/";
const REQUEST_TIMEOUT_MS = 10_000;
/** Google's largest bias circle. Results nearer the current office rank first, others still show. */
const BIAS_RADIUS_M = 50_000;
const MAX_SUGGESTIONS = 6;

// Only what the picker shows: Autocomplete is free inside a session that ends in a Details call,
// and Details with these fields stays in one tier. The types and label are what the form reads to
// guess the office type and product line, and they sit in the same tier as the name and position.
const SUGGESTION_FIELDS = [
  "suggestions.placePrediction.placeId",
  "suggestions.placePrediction.structuredFormat",
  "suggestions.placePrediction.text",
].join(",");
const DETAIL_FIELDS = "id,displayName,formattedAddress,location,types,primaryType,primaryTypeDisplayName,editorialSummary,reviews.text";

/** One row in the office picker: the business name and the address under it. */
export type PlaceSuggestion = { placeId: string; name: string; address: string };

/** The office as Google knows it. */
export type PlaceDetail = {
  placeId: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  /** Google's type tags, like "shoe_store". Empty when Google lists none. */
  types: string[];
  primaryType: string | null;
  /** Google's own wording for the primary type, like "Shoe store". */
  primaryTypeLabel: string | null;
  /** Google's one-line description of the place, when it has one. */
  summary: string | null;
  /** What customers wrote about it, which often names what it sells when the name does not. */
  reviewText: string;
};

type Prediction = {
  placeId?: string;
  text?: { text?: string };
  structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } };
};

/**
 * Asks Google for places matching what the admin typed, like "Gogo Jutta Ghar, Ason".
 *
 * @param input - The text typed so far
 * @param sessionToken - One per search, ended by `placeDetail`, so Google bills it as one lookup
 * @param near - Ranks places around this point first, usually the team's current office
 * @throws PlacesApiError when Google cannot be reached or refuses the request
 */
export async function suggestPlaces(
  apiKey: string,
  input: string,
  sessionToken: string,
  near?: { lat: number; lng: number } | null,
): Promise<PlaceSuggestion[]> {
  const body = {
    input,
    sessionToken,
    languageCode: "en",
    ...(near
      ? { locationBias: { circle: { center: { latitude: near.lat, longitude: near.lng }, radius: BIAS_RADIUS_M } } }
      : {}),
  };
  const response = await call(`Place search "${input}"`, AUTOCOMPLETE_URL, {
    method: "POST",
    headers: headers(apiKey, SUGGESTION_FIELDS),
    body: JSON.stringify(body),
  });
  const payload = (await response.json()) as { suggestions?: { placePrediction?: Prediction }[] };
  return (payload.suggestions ?? [])
    .map((suggestion) => toSuggestion(suggestion.placePrediction))
    .filter((suggestion): suggestion is PlaceSuggestion => suggestion !== null)
    .slice(0, MAX_SUGGESTIONS);
}

/**
 * Reads the name, address and position of the place the admin picked.
 *
 * @throws PlacesApiError when Google cannot be reached, refuses, or returns a place with no position
 */
export async function placeDetail(apiKey: string, placeId: string, sessionToken: string): Promise<PlaceDetail> {
  const url = `${DETAILS_URL}${encodeURIComponent(placeId)}?sessionToken=${encodeURIComponent(sessionToken)}`;
  const response = await call(`Place details for ${placeId}`, url, { method: "GET", headers: headers(apiKey, DETAIL_FIELDS) });
  const place = (await response.json()) as {
    id?: string;
    displayName?: { text?: string };
    formattedAddress?: string;
    location?: { latitude?: number; longitude?: number };
    types?: string[];
    primaryType?: string;
    primaryTypeDisplayName?: { text?: string };
    editorialSummary?: { text?: string };
    reviews?: { text?: { text?: string } }[];
  };
  const lat = place.location?.latitude;
  const lng = place.location?.longitude;
  if (typeof lat !== "number" || typeof lng !== "number") {
    throw new PlacesApiError(`Place ${placeId} came back without a position.`);
  }
  return {
    placeId: place.id ?? placeId,
    name: place.displayName?.text?.trim() || place.formattedAddress || "Office",
    address: withoutPlusCode(place.formattedAddress ?? ""),
    lat,
    lng,
    types: Array.isArray(place.types) ? place.types.filter((type) => typeof type === "string") : [],
    primaryType: place.primaryType ?? null,
    primaryTypeLabel: place.primaryTypeDisplayName?.text?.trim() || null,
    summary: place.editorialSummary?.text?.trim() || null,
    reviewText: (place.reviews ?? []).map((review) => review.text?.text ?? "").join(" "),
  };
}

// Google leads some addresses with a plus code ("P856+3Q9, Jagatsundar Marg"), which means nothing to a reader.
const PLUS_CODE_PREFIX = /^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3},\s*/i;

function withoutPlusCode(address: string): string {
  return address.replace(PLUS_CODE_PREFIX, "");
}

function toSuggestion(prediction: Prediction | undefined): PlaceSuggestion | null {
  if (!prediction?.placeId) return null;
  const name = prediction.structuredFormat?.mainText?.text ?? prediction.text?.text;
  if (!name) return null;
  return { placeId: prediction.placeId, name, address: prediction.structuredFormat?.secondaryText?.text ?? "" };
}

function headers(apiKey: string, fieldMask: string): Record<string, string> {
  return { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": fieldMask };
}

async function call(what: string, url: string, init: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new PlacesApiError(`${what} could not reach Google: ${reason}`);
  }
  if (!response.ok) {
    throw new PlacesApiError(`${what} failed with HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`);
  }
  return response;
}
