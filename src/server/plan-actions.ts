"use server";

import { updateTag } from "next/cache";
import { after } from "next/server";

import { mayOpenRouteDay } from "./access";
import { planTag, teamTags } from "./cache-tags";
import { receivesNotifications, VISITS_NEED_NOTIFICATIONS } from "./data/notifications";
import * as plans from "./data/plans";
import * as events from "./notifications/events";
import { readVapidConfig } from "./notifications/push";
import { attempt, forbidden, ok, type ActionResult } from "./result";
import { getRoadPath } from "./plans";
import { getSessionUser } from "./session";
import type { CreatePlanInput, ReplanResult, RoadPath, SetStopStatusInput, StopStatusResult } from "./types";

function refreshPlan(workspaceId: string, planId: string): void {
  // `plans` covers the plan list, the overview and the visit counts on reps and leads.
  updateTag(teamTags(workspaceId).plans);
  updateTag(planTag(planId));
}

/** Runs a plan change for the caller's team and refreshes that plan's caches when it worked. */
function refreshingPlan<T>(change: (workspaceId: string) => Promise<ActionResult<T>>, planIdOf: (data: T) => string) {
  return async (user: { workspaceId: string }): Promise<ActionResult<T>> => {
    const result = await change(user.workspaceId);
    if (result.ok) refreshPlan(user.workspaceId, planIdOf(result.data));
    return result;
  };
}

/**
 * Build a plan with the engine and save it, then tell each rep on it. Admins only. Takes a few seconds.
 *
 * @param input - Start date "YYYY-MM-DD" (at most a year away), WEEK or MONTH,
 *   at least one active rep, MORNING or FULL_DAY. An empty name gets a default.
 * @returns The new plan's id, or field errors keyed by `name`, `startDate`, `horizon`, `repIds`, `shift`
 */
export async function createPlan(input: CreatePlanInput): Promise<ActionResult<{ id: string }>> {
  const result = await attempt(
    "make the plan",
    refreshingPlan((workspaceId) => plans.createPlan(workspaceId, input), (data) => data.id),
  );
  if (!result.ok) return result;
  after(() => events.planAssigned(result.data.id));
  return result;
}

/** Delete a plan and its routes, then tell its reps. Admins only. */
export async function deletePlan(id: string): Promise<ActionResult<{ id: string }>> {
  const result = await attempt(
    "delete the plan",
    refreshingPlan((workspaceId) => plans.deletePlan(workspaceId, id), (data) => data.id),
  );
  if (!result.ok) return result;
  const { name, repIds } = result.data;
  after(() => events.planDeleted(name, repIds));
  return ok({ id: result.data.id });
}

/**
 * Give a plan a new name. Admins only.
 *
 * @param name - 1 to 80 characters
 */
export async function renamePlan(id: string, name: string): Promise<ActionResult<{ id: string; name: string }>> {
  return attempt("rename the plan", refreshingPlan((workspaceId) => plans.renamePlan(workspaceId, id, name), (data) => data.id));
}

/**
 * Record how a visit went: PLANNED, VISITED, SKIPPED or NOT_INTERESTED. A rep may record stops on
 * their own routes, and only with notifications on; an admin on any. When the last open stop of a
 * day is recorded, admins are told.
 *
 * @param input - Leaving `note` out keeps the note already there. An empty note clears it.
 * @returns The stop as saved, with its plan id
 */
export async function setStopStatus(input: SetStopStatusInput): Promise<ActionResult<StopStatusResult>> {
  const result = await attempt(
    "save the visit",
    async (user) => {
      // A server without push keys cannot send anything, so it cannot ask reps to turn them on.
      if (user.role === "REP" && readVapidConfig() && !(await receivesNotifications(user.id))) {
        return forbidden(VISITS_NEED_NOTIFICATIONS);
      }
      return refreshingPlan(() => plans.setStopStatus(input, user), (data) => data.planId)(user);
    },
    "signed-in",
  );
  if (!result.ok) return result;
  if (result.data.dayComplete) after(() => events.dayFinished(result.data.routeDayId));
  return result;
}

/**
 * Plan the rest of a plan again from today, then tell its reps. Past days and every VISITED or
 * NOT_INTERESTED stop stay. SKIPPED stops are planned again. Admins only. Takes a few seconds.
 *
 * @returns How many open visits moved to another rep or day, and how many leads gained a visit
 */
export async function replanRemaining(planId: string): Promise<ActionResult<ReplanResult>> {
  const result = await attempt(
    "plan the remaining days",
    refreshingPlan((workspaceId) => plans.replanRemaining(workspaceId, planId), () => planId),
  );
  if (!result.ok) return result;
  if (result.data.moved + result.data.added > 0) after(() => events.planReplanned(planId));
  return result;
}

/** `getRoadPath` for client components, which cannot import the server reads. A rep gets only their own days. */
export async function loadRoadPathAction(routeDayId: string): Promise<RoadPath> {
  const user = await getSessionUser();
  if (!user?.workspaceId) return { points: [], source: "straight" };
  const actor = { ...user, workspaceId: user.workspaceId };
  if (!(await mayOpenRouteDay(actor, routeDayId))) return { points: [], source: "straight" };
  return getRoadPath(actor.workspaceId, routeDayId);
}
