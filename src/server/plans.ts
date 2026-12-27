import { cacheLife, cacheTag } from "next/cache";

import type { RepCurvePoint } from "@/lib/engine";

import { CURVE_CACHE_LIFE, planTag, READ_CACHE_LIFE, teamTags } from "./cache-tags";
import { loadPlan, loadPlanSummaries, loadRepCurve } from "./data/plans";
import { loadRoadPath } from "./data/road-path";
import type { PlanSummary, PlanView, RoadPath } from "./types";

// Cached reads for server components, one cache entry per team. Actions live in ./plan-actions.

/** @returns The team's plans as list rows with totals and progress, newest first */
export async function listPlans(workspaceId: string): Promise<PlanSummary[]> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  const tags = teamTags(workspaceId);
  cacheTag(tags.plans, tags.reps);
  return loadPlanSummaries(workspaceId);
}

/**
 * @param id - Plan id
 * @returns The plan with rules, office, days, reps, route days, leads, backlog
 *   and per-rep totals, or null when the team has no such plan
 */
export async function getPlan(workspaceId: string, id: string): Promise<PlanView | null> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  const tags = teamTags(workspaceId);
  cacheTag(planTag(id), tags.plans, tags.reps, tags.leads);
  return loadPlan(workspaceId, id);
}

/**
 * What each extra rep would buy on a plan's dates and rules, over the leads
 * stored now. Takes a few seconds the first time, then comes from the cache
 * until leads change.
 *
 * @returns One point per team size from 1 to 6, or an empty list when the team has no such plan
 */
export async function getRepCurve(workspaceId: string, planId: string): Promise<RepCurvePoint[]> {
  "use cache";
  cacheLife(CURVE_CACHE_LIFE);
  cacheTag(teamTags(workspaceId).leads);
  return loadRepCurve(workspaceId, planId);
}

/**
 * The path a rep drives on one route day: office, stops in order, office.
 *
 * Not cached by Next: the street path is stored on the route day after the
 * first request, so later calls are one database read. Render it inside
 * `<Suspense>`, or call `loadRoadPathAction` from a client component.
 *
 * @returns Points and "road", or straight segments and "straight" when the directions service fails
 */
export async function getRoadPath(workspaceId: string, routeDayId: string): Promise<RoadPath> {
  return loadRoadPath(workspaceId, routeDayId);
}
