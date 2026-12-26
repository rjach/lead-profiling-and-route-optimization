import { getRoadPath } from "@/server/plans";

/**
 * The street path of one route day. A GET rather than the server action, because actions run one at
 * a time and a slow directions service would hold up the outcome a rep has just tapped.
 */
export async function GET(_request: Request, { params }: RouteContext<"/itinerary/road-path/[routeDayId]">) {
  const { routeDayId } = await params;
  return Response.json(await getRoadPath(routeDayId));
}
