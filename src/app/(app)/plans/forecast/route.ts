import { forecastNewPlan } from "@/server/data/plans";
import { teamOrDeny } from "@/server/session";

/**
 * GET /plans/forecast?startDate=2027-01-04&horizon=WEEK&shift=MORNING&repIds=a,b
 * A custom length adds `horizon=CUSTOM&dayCount=12`.
 *
 * What the new plan form would make, before it is saved: visits, coverage, time out per rep and
 * the working days covering every lead would take. A GET rather than a server action, because
 * actions run one at a time and the form asks again whenever a choice changes.
 */
export async function GET(request: Request): Promise<Response> {
  const team = await teamOrDeny(true);
  if ("denied" in team) return team.denied;
  const query = new URL(request.url).searchParams;
  const result = await forecastNewPlan(team.user.workspaceId, {
    startDate: query.get("startDate") ?? "",
    horizon: query.get("horizon") ?? "",
    dayCount: query.get("dayCount") ?? "",
    travelMode: query.get("travelMode") ?? "",
    shift: query.get("shift") ?? "",
    repIds: (query.get("repIds") ?? "").split(",").filter(Boolean),
  });
  if (!result.ok) return Response.json({ error: result.error }, { status: 400 });
  return Response.json(result.data);
}
