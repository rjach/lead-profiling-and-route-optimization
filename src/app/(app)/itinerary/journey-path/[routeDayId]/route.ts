import { mayOpenRouteDay } from "@/server/access";
import { loadJourneyPath } from "@/server/data/road-path";
import { teamOrDeny } from "@/server/session";
import type { JourneyPath, TravelMode } from "@/server/types";

const EMPTY: JourneyPath = { points: [], source: "straight", legs: [], home: null };

function readCoordinate(value: string | null, limit: number): number | null {
  if (value === null || value.trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && Math.abs(number) <= limit ? number : null;
}

/**
 * GET /itinerary/journey-path/:routeDayId?lat=27.7&lng=85.3&mode=walk
 *
 * The way from the rep's current position through the day's open stops. A GET rather than a
 * server action, because it is asked for again as the rep moves and must not queue behind the
 * visit outcomes they tap.
 */
export async function GET(request: Request, { params }: RouteContext<"/itinerary/journey-path/[routeDayId]">) {
  const { routeDayId } = await params;
  const team = await teamOrDeny();
  if ("denied" in team) return team.denied;
  const { user } = team;
  const query = new URL(request.url).searchParams;
  const lat = readCoordinate(query.get("lat"), 90);
  const lng = readCoordinate(query.get("lng"), 180);
  if (lat === null || lng === null) return Response.json({ error: "Send the current position as lat and lng." }, { status: 400 });
  // A rep gets only their own days; anything else looks the same as a day with nothing open.
  if (!(await mayOpenRouteDay(user, routeDayId))) return Response.json(EMPTY);
  const mode: TravelMode = query.get("mode") === "walk" ? "walk" : "drive";
  return Response.json(await loadJourneyPath(user.workspaceId, routeDayId, { lat, lng }, mode));
}
