import { getLead } from "@/server/leads";
import { teamOrDeny } from "@/server/session";

/** The visits planned for one lead, read by its detail panel. */
export async function GET(_request: Request, { params }: RouteContext<"/leads/[leadId]/visits">) {
  const team = await teamOrDeny(true);
  if ("denied" in team) return team.denied;
  const { leadId } = await params;
  const lead = await getLead(team.user.workspaceId, leadId);
  if (!lead) return Response.json({ error: "There is no lead with this id." }, { status: 404 });
  return Response.json(lead.visits);
}
