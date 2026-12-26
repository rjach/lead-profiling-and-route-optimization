import { getRepCurve } from "@/server/plans";

/** Loaded by the coverage view when it opens. A GET, so the seconds it takes never hold up a server action. */
export async function GET(_request: Request, { params }: RouteContext<"/plans/[planId]/rep-curve">) {
  const { planId } = await params;
  return Response.json(await getRepCurve(planId));
}
