import { z } from "zod";

import { failFromZod, ok, type ActionResult } from "../result";
import type { OfficeView } from "../types";

const NAME_MIN_LENGTH = 2;
const NAME_MAX_LENGTH = 80;
const QUERY_MIN_LENGTH = 2;
const QUERY_MAX_LENGTH = 120;
const NO_PLACE = "Search for your office and pick it from the list.";

const officeSchema = z.object({
  name: z
    .string("Enter the office's name.")
    .trim()
    .min(NAME_MIN_LENGTH, `Enter a name of at least ${NAME_MIN_LENGTH} characters.`)
    .max(NAME_MAX_LENGTH, `Keep the name to ${NAME_MAX_LENGTH} characters or fewer.`),
  lat: z.number(NO_PLACE).min(-90, NO_PLACE).max(90, NO_PLACE),
  lng: z.number(NO_PLACE).min(-180, NO_PLACE).max(180, NO_PLACE),
});

// Google session tokens are ours to make; the client sends a UUID. Place IDs are URL-safe base64.
const sessionTokenSchema = z.uuid();
const placeIdSchema = z.string().regex(/^[A-Za-z0-9_-]{10,300}$/);
const querySchema = z.string().trim().min(QUERY_MIN_LENGTH).max(QUERY_MAX_LENGTH);

/** Checks what the office form sent. A missing position is reported on `place`, the search field. */
export function parseOfficeInput(input: unknown): ActionResult<OfficeView> {
  const parsed = officeSchema.safeParse(input);
  if (!parsed.success) {
    const failed = failFromZod(parsed.error);
    const { lat, lng, ...rest } = failed.fieldErrors ?? {};
    const place = lat ?? lng;
    return { ...failed, fieldErrors: place ? { ...rest, place } : rest };
  }
  return ok(parsed.data);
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
