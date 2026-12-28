import { z } from "zod";

import { MAX_SEARCH_RADIUS_KM, MIN_SEARCH_RADIUS_KM, SEARCH_RADIUS_STEP_KM } from "@/lib/config";
import { MAX_OFFICE_TYPES, MAX_PRODUCT_LINES, findCategory, isOfficeType, ownsTargets } from "@/lib/leads/catalog";

import { failFromZod, ok, type ActionResult } from "../result";
import type { OfficeSettingsView } from "../types";

const NAME_MIN_LENGTH = 2;
const NAME_MAX_LENGTH = 80;
const QUERY_MIN_LENGTH = 2;
const QUERY_MAX_LENGTH = 120;
const NO_PLACE = "Search for your office and pick it from the list.";
const NO_OFFICE_TYPE = "Add at least one kind of office.";
const TOO_MANY_OFFICE_TYPES = `Keep it to ${MAX_OFFICE_TYPES} kinds of office or fewer.`;
const UNKNOWN_OFFICE_TYPE = "One of the kinds of office has a name Rounds cannot save. Remove it and type it again.";
const NO_CATEGORY = "Add what you sell, so Rounds knows which businesses to look for.";
const TOO_MANY_CATEGORIES = `Keep it to ${MAX_PRODUCT_LINES} product lines or fewer, so searches stay focused.`;
const UNKNOWN_CATEGORY = "One of the product lines is not one Rounds can search for. Remove it and add it again.";
const NO_TARGETS = "Tick at least one kind of business for each product line.";
const TARGETS_PER_LINE = 6;
const MAX_TARGETS = MAX_PRODUCT_LINES * TARGETS_PER_LINE;

/** Rounds to the nearest step, so 4.26 saves as 4.5 and every radius makes the same search area key. */
const snapRadius = (km: number) => Math.round(km / SEARCH_RADIUS_STEP_KM) * SEARCH_RADIUS_STEP_KM;

const officeSchema = z.object({
  name: z
    .string("Enter the office's name.")
    .trim()
    .min(NAME_MIN_LENGTH, `Enter a name of at least ${NAME_MIN_LENGTH} characters.`)
    .max(NAME_MAX_LENGTH, `Keep the name to ${NAME_MAX_LENGTH} characters or fewer.`),
  lat: z.number(NO_PLACE).min(-90, NO_PLACE).max(90, NO_PLACE),
  lng: z.number(NO_PLACE).min(-180, NO_PLACE).max(180, NO_PLACE),
  radiusKm: z
    .number("Enter how far to search, in km.")
    .min(MIN_SEARCH_RADIUS_KM, `Search at least ${MIN_SEARCH_RADIUS_KM} km.`)
    .max(MAX_SEARCH_RADIUS_KM, `Keep the search to ${MAX_SEARCH_RADIUS_KM} km or less.`)
    .transform(snapRadius),
  officeTypes: z
    .array(z.string(NO_OFFICE_TYPE), NO_OFFICE_TYPE)
    .min(1, NO_OFFICE_TYPE)
    .max(MAX_OFFICE_TYPES, TOO_MANY_OFFICE_TYPES)
    .refine((types) => types.every(isOfficeType), UNKNOWN_OFFICE_TYPE)
    .transform((types) => [...new Set(types.filter(isOfficeType))]),
  categories: z
    .array(z.string(), NO_CATEGORY)
    .min(1, NO_CATEGORY)
    .max(MAX_PRODUCT_LINES, TOO_MANY_CATEGORIES)
    .refine((ids) => ids.every((id) => findCategory(id)?.selectable === true), UNKNOWN_CATEGORY)
    .transform((ids) => [...new Set(ids)]),
  targets: z.array(z.string(), NO_TARGETS).min(1, NO_TARGETS).max(MAX_TARGETS, NO_TARGETS),
});

// Google session tokens are ours to make; the client sends a UUID. Place IDs are URL-safe base64.
const sessionTokenSchema = z.uuid();
const placeIdSchema = z.string().regex(/^[A-Za-z0-9_-]{10,300}$/);
const querySchema = z.string().trim().min(QUERY_MIN_LENGTH).max(QUERY_MAX_LENGTH);

/**
 * Checks what the office form sent. A missing position is reported on `place`, the search field, and
 * a bad radius on `radius`. Every chosen business type must belong to one of the chosen product lines,
 * and every line needs at least one, so a stale form can never save a search that does not fit.
 */
export function parseOfficeInput(input: unknown): ActionResult<OfficeSettingsView> {
  const parsed = officeSchema.safeParse(input);
  if (!parsed.success) {
    const failed = failFromZod(parsed.error);
    const { lat, lng, radiusKm, ...rest } = failed.fieldErrors ?? {};
    const fieldErrors = { ...rest, ...((lat ?? lng) ? { place: lat ?? lng } : {}), ...(radiusKm ? { radius: radiusKm } : {}) };
    return { ...failed, fieldErrors };
  }
  const { name, lat, lng, radiusKm, officeTypes, categories, targets } = parsed.data;
  if (!ownsTargets(categories, targets)) {
    return { ok: false, error: NO_TARGETS, reason: "invalid", fieldErrors: { targets: NO_TARGETS } };
  }
  return ok({ office: { name, lat, lng }, radiusKm, profile: { officeTypes, categories, targets } });
}

/** @returns The trimmed search text, or null when it is too short or too long to send to Google */
export function parsePlaceQuery(query: unknown): string | null {
  const parsed = querySchema.safeParse(query);
  return parsed.success ? parsed.data : null;
}

/** @returns True when both values look like what the picker sends, so nothing odd reaches Google's URL */
export function isPlacePick(placeId: unknown, sessionToken: unknown): boolean {
  return placeIdSchema.safeParse(placeId).success && sessionTokenSchema.safeParse(sessionToken).success;
}

/** @returns True when the value is a session token the picker could have made */
export function isSessionToken(value: unknown): boolean {
  return sessionTokenSchema.safeParse(value).success;
}
