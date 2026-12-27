import { mayOpenRouteDay } from "@/server/access";
import { getRoadPath } from "@/server/plans";
import { teamOrDeny } from "@/server/session";

/**
 * The street path of one route day. A GET rather than the server action, because actions run one at
 * a time and a slow directions service would hold up the outcome a rep has just tapped.
 */
export async function GET(_request: Request, { params }: RouteContext<"/itinerary/road-path/[routeDayId]">) {
  const { routeDayId } = await params;
  const team = await teamOrDeny();
  if ("denied" in team) return team.denied;
  const { user } = team;
  // A rep gets only their own days; anything else looks the same as a day that does not exist.
  if (!(await mayOpenRouteDay(user, routeDayId))) return Response.json({ points: [], source: "straight" });
  return Response.json(await getRoadPath(user.workspaceId, routeDayId));
}
