import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";

import { READ_CACHE_LIFE, teamTags } from "./cache-tags";
import { loadOverview } from "./data/overview";
import { officeToday } from "./dates";
import type { Day, OverviewView } from "./types";

async function overviewFor(workspaceId: string, today: Day): Promise<OverviewView> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  const tags = teamTags(workspaceId);
  cacheTag(tags.leads, tags.reps, tags.plans, tags.team);
  return loadOverview(workspaceId, today);
}

/**
 * Everything the home screen shows: lead and rep counts, the plan that covers
 * today (or else the newest plan), today's route per rep, and the next
 * working day's routes when today has no stops.
 *
 * "Today" is read per request, so call this inside `<Suspense>`. The data
 * behind it is cached per day.
 */
export async function getOverview(workspaceId: string): Promise<OverviewView> {
  // Without this the build would freeze "today" at the day of the build.
  await connection();
  return overviewFor(workspaceId, officeToday());
}
