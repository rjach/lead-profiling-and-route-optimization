"use server";

import { updateTag } from "next/cache";

import { placeDetail, suggestPlaces, type PlaceDetail, type PlaceSuggestion } from "@/lib/leads/office-places";

import { teamTags } from "./cache-tags";
import { isPlacePick, isSessionToken, parseOfficeInput, parsePlaceQuery } from "./data/office-input";
import { loadOffice, saveWorkspaceOffice } from "./data/workspaces";
import { attempt, fail, ok, type ActionResult } from "./result";
import type { OfficeView } from "./types";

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
 * The name, address and position of the place picked in the office picker. Admins only.
 * Saving is a separate step, so the admin can check the map and the name first.
 */
export async function readOfficePlace(placeId: string, sessionToken: string): Promise<ActionResult<PlaceDetail>> {
  return attempt("read the place", async () => {
    if (!isPlacePick(placeId, sessionToken)) return fail("Pick the place from the list again.", "invalid");
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) return fail(NO_KEY);
    try {
      return ok(await placeDetail(apiKey, placeId, sessionToken));
    } catch (error) {
      console.error("Office place details failed:", error);
      return fail(GOOGLE_DOWN);
    }
  });
}

/**
 * Set or move the team's office. Admins only. Lead searches are centred on it and new plans start
 * from it; plans already made keep the office they were built from.
 *
 * @param input - The office's `name` and its position, from the place picker or this device
 * @returns The office as saved, or field errors keyed by `name` and `place`
 */
export async function saveOffice(input: { name: string; lat: number; lng: number }): Promise<ActionResult<OfficeView>> {
  return attempt("save the office", async ({ workspaceId }) => {
    const parsed = parseOfficeInput(input);
    if (!parsed.ok) return parsed;
    const saved = await saveWorkspaceOffice(workspaceId, parsed.data);
    const tags = teamTags(workspaceId);
    // Distances on every lead are measured from the office, so the lead caches go too.
    updateTag(tags.team);
    updateTag(tags.leads);
    return ok(saved.office as OfficeView);
  });
}
