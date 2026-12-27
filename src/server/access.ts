import type { TeamUser } from "@/lib/auth/config";
import { db } from "@/lib/db";

import { isObjectId } from "./dates";

/**
 * The parts of the signed-in person that decide what they may touch. Every query also filters by
 * `workspaceId`, so an admin acts for any rep of their own team and nobody else's.
 */
export type Actor = Pick<TeamUser, "role" | "repId" | "workspaceId">;

/** Messages for a rep reaching past their own routes. */
export const NOT_YOUR_ROUTE = "This visit is on another rep's route, so only an admin can change it.";
export const NOT_LINKED = "Your login is not linked to a rep yet. Ask your admin to give you app access from the Reps screen.";

/**
 * Whether the person may act for a rep: an admin for anyone, a rep only for themself.
 *
 * @param repId - The rep the record belongs to
 */
export function actsFor(actor: Actor, repId: string): boolean {
  return actor.role === "ADMIN" || (actor.repId !== null && actor.repId === repId);
}

/**
 * Whether the person may see one route day. Reads only the day's rep, so it is cheap to call before
 * a heavier load.
 */
export async function mayOpenRouteDay(actor: Actor, routeDayId: string): Promise<boolean> {
  if (!isObjectId(routeDayId)) return false;
  const day = await db.routeDay.findFirst({ where: { id: routeDayId, workspaceId: actor.workspaceId }, select: { repId: true } });
  return day !== null && actsFor(actor, day.repId);
}
