import { getRoadPath } from "@/server/plans";

/** The street path of one route day, loaded when its day is selected. */
export async function GET(_request: Request, { params }: RouteContext<"/plans/[planId]/road/[routeDayId]">) {
  const { routeDayId } = await params;
  return Response.json(await getRoadPath(routeDayId));
}
