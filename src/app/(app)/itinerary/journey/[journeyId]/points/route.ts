import { recordJourneyPoints } from "@/server/data/journeys";
import { teamOrDeny } from "@/server/session";

const STATUS_FOR_REASON = { invalid: 400, not_found: 404, forbidden: 403, busy: 409, failed: 500 } as const;

/**
 * POST /itinerary/journey/:journeyId/points with a JSON array of `{ lat, lng, at }`.
 *
 * A route rather than a server action so the phone can send the last points with `sendBeacon`
 * as the app closes, and so frequent position updates never hold up a tapped visit outcome.
 */
export async function POST(request: Request, { params }: RouteContext<"/itinerary/journey/[journeyId]/points">) {
  const { journeyId } = await params;
  const team = await teamOrDeny();
  if ("denied" in team) return team.denied;
  const { user } = team;
  let points: unknown;
  try {
    points = JSON.parse(await request.text());
  } catch {
    return Response.json({ error: "Send the positions as a JSON array." }, { status: 400 });
  }
  try {
    const result = await recordJourneyPoints(journeyId, points, user);
    if (!result.ok) return Response.json({ error: result.error }, { status: result.reason ? STATUS_FOR_REASON[result.reason] : 500 });
    return Response.json(result.data);
  } catch (error) {
    console.error(`Could not save positions for journey ${journeyId}:`, error);
    return Response.json({ error: "The positions were not saved. They will be sent again." }, { status: 500 });
  }
}
