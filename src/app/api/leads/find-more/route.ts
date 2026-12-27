import { revalidateTag } from "next/cache";

import { MAX_LEADS_PER_REQUEST } from "@/lib/leads/find-more-leads";
import { teamTags } from "@/server/cache-tags";
import { runFindMoreLeads } from "@/server/data/leads";
import { teamOrDeny } from "@/server/session";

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
  const team = await teamOrDeny(true);
  if ("denied" in team) return team.denied;
  const { workspaceId } = team.user;
  const count = parseCount(await request.json().catch(() => null));
  if (count === null) {
    return Response.json(
      { error: `Send { "count": n } where n is a whole number from 1 to ${MAX_LEADS_PER_REQUEST}.` },
      { status: 400 },
    );
  }
  const status = { invalid: 400, busy: 409, not_found: 404, forbidden: 403, failed: 502 } as const;
  try {
    const result = await runFindMoreLeads(workspaceId, count);
    if (!result.ok) return Response.json({ error: result.error }, { status: status[result.reason ?? "failed"] });
    return Response.json(result.data);
  } catch (error) {
    console.error("Find more leads failed:", error);
    return Response.json({ error: "Could not search for leads. See the server log." }, { status: 500 });
  } finally {
    // A search that fails midway can still have added leads, so this runs either way. `updateTag` is
    // for server actions only; `expire: 0` gives a route handler the same "gone now" result.
    revalidateTag(teamTags(workspaceId).leads, { expire: 0 });
  }
}
