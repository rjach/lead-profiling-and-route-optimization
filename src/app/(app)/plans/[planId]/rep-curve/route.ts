import { getRepCurve } from "@/server/plans";
import { teamOrDeny } from "@/server/session";

/** Loaded by the coverage view when it opens. A GET, so the seconds it takes never hold up a server action. */
export async function GET(_request: Request, { params }: RouteContext<"/plans/[planId]/rep-curve">) {
  const team = await teamOrDeny(true);
  if ("denied" in team) return team.denied;
  const { planId } = await params;
  return Response.json(await getRepCurve(team.user.workspaceId, planId));
}
