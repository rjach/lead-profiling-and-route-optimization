import { revalidateTag } from "next/cache";

import { LEAD_SEARCH_RADIUS_KM, OFFICE } from "@/lib/config";
import { db } from "@/lib/db";
import { findMoreLeads, MAX_LEADS_PER_REQUEST } from "@/lib/leads/find-more-leads";
import { createGooglePlacesClient } from "@/lib/leads/google-places";
import { LeadSearchBusyError } from "@/lib/leads/search-lock";
import { CACHE_TAGS } from "@/server/cache-tags";
import { getSessionUser } from "@/server/session";

// A request can make up to 25 Google calls in a row, which takes longer than the default limit.
export const maxDuration = 120;

function parseCount(body: unknown): number | null {
  const count = (body as { count?: unknown } | null)?.count;
  const isValid =
    typeof count === "number" && Number.isInteger(count) && count >= 1 && count <= MAX_LEADS_PER_REQUEST;
  return isValid ? count : null;
}

/**
 * POST /api/leads/find-more
 *
 * Body: { "count": 25 }, how many new leads to add (1 to MAX_LEADS_PER_REQUEST).
 * Responds with how many were added, the new total and why the search stopped.
 */
export async function POST(request: Request): Promise<Response> {
  if (!(await getSessionUser())) return Response.json({ error: "Sign in to Rounds to continue." }, { status: 401 });
  const count = parseCount(await request.json().catch(() => null));
  if (count === null) {
    return Response.json(
      { error: `Send { "count": n } where n is a whole number from 1 to ${MAX_LEADS_PER_REQUEST}.` },
      { status: 400 },
    );
  }
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "GOOGLE_API_KEY is not set on the server." }, { status: 500 });
  }

  try {
    const result = await findMoreLeads(count, {
      db,
      places: createGooglePlacesClient(apiKey),
      area: { office: OFFICE, radiusKm: LEAD_SEARCH_RADIUS_KM },
    });
    const nothingAddedBecauseGoogleFailed = result.stoppedBecause === "search_failed" && result.added === 0;
    return Response.json(result, { status: nothingAddedBecauseGoogleFailed ? 502 : 200 });
  } catch (error) {
    if (error instanceof LeadSearchBusyError) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    console.error("Find more leads failed:", error);
    return Response.json({ error: "Could not search for leads. See the server log." }, { status: 500 });
  } finally {
    // A search that fails midway can still have added leads, so this runs either way. `updateTag` is
    // for server actions only; `expire: 0` gives a route handler the same "gone now" result.
    revalidateTag(CACHE_TAGS.leads, { expire: 0 });
  }
}
