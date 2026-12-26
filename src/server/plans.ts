import { cacheLife, cacheTag } from "next/cache";

import type { RepCurvePoint } from "@/lib/engine";

import { CACHE_TAGS, CURVE_CACHE_LIFE, planTag, READ_CACHE_LIFE } from "./cache-tags";
import { loadPlan, loadPlanSummaries, loadRepCurve } from "./data/plans";
import { loadRoadPath } from "./data/road-path";
import type { PlanSummary, PlanView, RoadPath } from "./types";

// Cached reads for server components. Actions live in ./plan-actions.

/** @returns Every plan as a list row with totals and progress, newest first */
export async function listPlans(): Promise<PlanSummary[]> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  cacheTag(CACHE_TAGS.plans, CACHE_TAGS.reps);
  return loadPlanSummaries();
}

/**
 * @param id - Plan id
 * @returns The plan with rules, office, days, reps, route days, leads, backlog
 *   and per-rep totals, or null when there is no such plan
 */
export async function getPlan(id: string): Promise<PlanView | null> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  cacheTag(planTag(id), CACHE_TAGS.reps, CACHE_TAGS.leads);
  return loadPlan(id);
}

/**
 * What each extra rep would buy on a plan's dates and rules, over the leads
 * stored now. Takes a few seconds the first time, then comes from the cache
 * until leads change.
 *
 * @returns One point per team size from 1 to 6, or an empty list when there is no such plan
 */
export async function getRepCurve(planId: string): Promise<RepCurvePoint[]> {
  "use cache";
  cacheLife(CURVE_CACHE_LIFE);
  cacheTag(CACHE_TAGS.leads);
  return loadRepCurve(planId);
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
export async function getRoadPath(routeDayId: string): Promise<RoadPath> {
  return loadRoadPath(routeDayId);
}
