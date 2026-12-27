import { actsFor } from "@/server/access";
import { loadJourneys } from "@/server/data/journeys";
import { fromDay } from "@/server/dates";
import { teamOrDeny } from "@/server/session";

/**
 * GET /itinerary/journey-live/:repId?date=2027-01-04
 *
 * A rep's journey on one day as it is now, so an admin's map can follow them while they move.
 * Answers `null` when there is no journey yet.
 */
export async function GET(request: Request, { params }: RouteContext<"/itinerary/journey-live/[repId]">) {
  const { repId } = await params;
  const team = await teamOrDeny();
  if ("denied" in team) return team.denied;
  const { user } = team;
  if (!actsFor(user, repId)) return Response.json({ error: "Only an admin can follow another rep." }, { status: 403 });
  const date = new URL(request.url).searchParams.get("date") ?? "";
  if (!fromDay(date)) return Response.json({ error: "Send the day as date=YYYY-MM-DD." }, { status: 400 });
  const journeys = await loadJourneys(user.workspaceId, repId, [date]);
  return Response.json(journeys[date] ?? null, { headers: { "Cache-Control": "no-store" } });
}
