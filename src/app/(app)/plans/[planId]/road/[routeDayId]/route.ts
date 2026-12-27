import { getRoadPath } from "@/server/plans";
import { teamOrDeny } from "@/server/session";

/** The street path of one route day, loaded when its day is selected. */
export async function GET(_request: Request, { params }: RouteContext<"/plans/[planId]/road/[routeDayId]">) {
  const team = await teamOrDeny(true);
  if ("denied" in team) return team.denied;
  const { routeDayId } = await params;
  return Response.json(await getRoadPath(team.user.workspaceId, routeDayId));
}
