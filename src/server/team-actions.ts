"use server";

import { updateTag } from "next/cache";

import { placeDetail, suggestPlaces, type PlaceSuggestion } from "@/lib/leads/office-places";
import { countBusinessesNear, type AreaCount } from "@/lib/leads/area-check";
import { MAX_PRODUCT_LINES, findCategory } from "@/lib/leads/catalog";
import { MAX_SEARCH_RADIUS_KM, MIN_SEARCH_RADIUS_KM } from "@/lib/config";
import { suggestProfile } from "@/lib/leads/office-profile";

import { teamTags } from "./cache-tags";
import { isPlacePick, isSessionToken, parseOfficeInput, parsePlaceQuery } from "./data/office-input";
import { loadOffice, saveWorkspaceOffice } from "./data/workspaces";
import { attempt, fail, ok, type ActionResult } from "./result";
import type { OfficePlaceView, OfficeSettingsView } from "./types";

const NO_KEY = "Place search is not set up yet. Ask whoever runs Rounds to add the Google key, then try again.";
const GOOGLE_DOWN = "Google did not answer. Try again in a moment.";

/**
 * Places whose name or address matches what the admin typed, for the office picker. Admins only.
 *
 * @param query - What was typed so far, like "Gogo Jutta Ghar, Ason". Under two letters returns nothing.
 * @param sessionToken - A UUID the picker makes per search, so Google bills the search as one lookup
 */
export async function searchOfficePlaces(query: string, sessionToken: string): Promise<ActionResult<PlaceSuggestion[]>> {
  return attempt("search places", async ({ workspaceId }) => {
    const text = parsePlaceQuery(query);
    if (text === null) return ok([]);
    if (!isSessionToken(sessionToken)) return fail("Reload the page, then search again.", "invalid");
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) return fail(NO_KEY);
    try {
      return ok(await suggestPlaces(apiKey, text, sessionToken, await loadOffice(workspaceId)));
    } catch (error) {
      console.error("Office place search failed:", error);
      return fail(GOOGLE_DOWN);
    }
  });
}

/**
 * The name, address and position of the place picked in the office picker, with a guess at the kind
 * of office and what it sells, read from Google's types and the business name. Admins only.
 * Saving is a separate step, so the admin can check the map, the name and the guess first.
 */
export async function readOfficePlace(placeId: string, sessionToken: string): Promise<ActionResult<OfficePlaceView>> {
  return attempt("read the place", async () => {
    if (!isPlacePick(placeId, sessionToken)) return fail("Pick the place from the list again.", "invalid");
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) return fail(NO_KEY);
    try {
      const place = await placeDetail(apiKey, placeId, sessionToken);
      // The review text only feeds the guess; the screen never shows it, so it is not sent down.
      const view: OfficePlaceView = { ...place, suggestion: suggestProfile(place) };
      delete (view as Partial<typeof place>).reviewText;
      return ok(view);
    } catch (error) {
      console.error("Office place details failed:", error);
      return fail(GOOGLE_DOWN);
    }
  });
}

/**
 * Set or move the team's office, and choose how far to search and what to search for. Admins only.
 * Lead searches are centred on the office and run only the chosen business types; new plans start
 * from it. Plans and leads already made are kept.
 *
 * @param input - The office `name` and position (from the place picker or this device), `radiusKm`,
 *   and the profile: `officeTypes`, `categories` (product lines) and the `targets` (search labels) to run
 * @returns The settings as saved, or field errors keyed by `name`, `place`, `radius`, `officeTypes`,
 *   `categories` and `targets`
 */
export async function saveOffice(input: {
  name: string;
  lat: number;
  lng: number;
  radiusKm: number;
  officeTypes: string[];
  categories: string[];
  targets: string[];
}): Promise<ActionResult<OfficeSettingsView>> {
  return attempt("save the office", async ({ workspaceId }) => {
    const parsed = parseOfficeInput(input);
    if (!parsed.ok) return parsed;
    await saveWorkspaceOffice(workspaceId, parsed.data);
    const tags = teamTags(workspaceId);
    // Distances on every lead are measured from the office, the search status follows the radius and
    // the chosen searches, and lead scores follow the product lines, so the lead caches go too.
    updateTag(tags.team);
    updateTag(tags.leads);
    return ok(parsed.data);
  });
}

/**
 * Checks Google Maps for how many businesses of each type of the chosen product lines sit within the
 * radius of a point, so the admin can see which business types will produce leads. Nothing is saved.
 * Admins only.
 *
 * @param categoryIds - The product lines on the form, catalog ids or lines the admin typed
 * @returns Counts keyed by search label, for every line at once
 */
export async function checkAreaBusinesses(
  lat: number,
  lng: number,
  radiusKm: number,
  categoryIds: string[],
): Promise<ActionResult<Record<string, AreaCount>>> {
  return attempt("check the area", async () => {
    const validPoint = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    const validRadius = radiusKm >= MIN_SEARCH_RADIUS_KM && radiusKm <= MAX_SEARCH_RADIUS_KM;
    const validLines =
      Array.isArray(categoryIds) &&
      categoryIds.length > 0 &&
      categoryIds.length <= MAX_PRODUCT_LINES &&
      categoryIds.every((id) => typeof id === "string" && findCategory(id)?.selectable === true);
    if (!validPoint || !validRadius || !validLines) return fail("Check the position, radius and product lines.", "invalid");
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) return fail(NO_KEY);
    const perLine = await Promise.all(
      [...new Set(categoryIds)].map((id) => countBusinessesNear(apiKey, id, { lat, lng }, radiusKm)),
    );
    return ok(Object.assign({}, ...perLine));
  });
}
