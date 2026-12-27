"use server";

import { updateTag } from "next/cache";

import { CACHE_TAGS, planTag } from "./cache-tags";
import * as plans from "./data/plans";
import { loadRoadPath } from "./data/road-path";
import { attempt, type ActionResult } from "./result";
import { requireSessionUser } from "./session";
import type { CreatePlanInput, ReplanResult, RoadPath, SetStopStatusInput, StopStatusResult } from "./types";

function refreshPlan(planId: string): void {
  // `plans` covers the plan list, the overview and the visit counts on reps and leads.
  updateTag(CACHE_TAGS.plans);
  updateTag(planTag(planId));
}

/**
 * Build a plan with the engine and save it. Takes a few seconds.
 *
 * @param input - Start date "YYYY-MM-DD" (at most a year away), WEEK or MONTH,
 *   at least one active rep, MORNING or FULL_DAY. An empty name gets a default.
 * @returns The new plan's id, or field errors keyed by `name`, `startDate`, `horizon`, `repIds`, `shift`
 */
export async function createPlan(input: CreatePlanInput): Promise<ActionResult<{ id: string }>> {
  const result = await attempt("make the plan", () => plans.createPlan(input));
  if (result.ok) refreshPlan(result.data.id);
  return result;
}

/** Delete a plan and its routes. */
export async function deletePlan(id: string): Promise<ActionResult<{ id: string }>> {
  const result = await attempt("delete the plan", () => plans.deletePlan(id));
  if (result.ok) refreshPlan(result.data.id);
  return result;
}

/**
 * Give a plan a new name.
 *
 * @param name - 1 to 80 characters
 */
export async function renamePlan(id: string, name: string): Promise<ActionResult<{ id: string; name: string }>> {
  const result = await attempt("rename the plan", () => plans.renamePlan(id, name));
  if (result.ok) refreshPlan(result.data.id);
  return result;
}

/**
 * Record how a visit went: PLANNED, VISITED, SKIPPED or NOT_INTERESTED.
 *
 * @param input - Leaving `note` out keeps the note already there. An empty note clears it.
 * @returns The stop as saved, with its plan id
 */
export async function setStopStatus(input: SetStopStatusInput): Promise<ActionResult<StopStatusResult>> {
  const result = await attempt("save the visit", () => plans.setStopStatus(input));
  if (result.ok) refreshPlan(result.data.planId);
  return result;
}

/**
 * Plan the rest of a plan again from today. Past days and every VISITED or
 * NOT_INTERESTED stop stay. SKIPPED stops are planned again. Takes a few seconds.
 *
 * @returns How many open visits moved to another rep or day, and how many leads gained a visit
 */
export async function replanRemaining(planId: string): Promise<ActionResult<ReplanResult>> {
  const result = await attempt("plan the remaining days", () => plans.replanRemaining(planId));
  if (result.ok) refreshPlan(planId);
  return result;
}

/**
 * `getRoadPath` for client components, which cannot import the server reads.
 * Changes nothing a screen shows, so no cache tag is updated.
 */
export async function loadRoadPathAction(routeDayId: string): Promise<RoadPath> {
  await requireSessionUser();
  return loadRoadPath(routeDayId);
}
