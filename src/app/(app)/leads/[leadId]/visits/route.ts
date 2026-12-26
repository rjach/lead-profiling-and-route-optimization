import { getLead } from "@/server/leads";

/** The visits planned for one lead, read by its detail panel. */
export async function GET(_request: Request, { params }: RouteContext<"/leads/[leadId]/visits">) {
  const { leadId } = await params;
  const lead = await getLead(leadId);
  if (!lead) return Response.json({ error: "There is no lead with this id." }, { status: 404 });
  return Response.json(lead.visits);
}
