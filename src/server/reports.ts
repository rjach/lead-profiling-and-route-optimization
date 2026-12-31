import { cacheLife, cacheTag } from "next/cache";

import { READ_CACHE_LIFE, teamTags } from "./cache-tags";
import { loadReport } from "./data/reports";
import type { ReportRange, ReportView } from "./types";

// Cached reads for server components, one cache entry per team and range.

/** @returns Visits, results and km for the team over the range, refreshed by every visit or plan change */
export async function getReport(workspaceId: string, range: ReportRange): Promise<ReportView> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  const tags = teamTags(workspaceId);
  // Visits live on plans; names come from reps; directions and lines from leads and the office.
  cacheTag(tags.plans, tags.reps, tags.leads, tags.team);
  return loadReport(workspaceId, range);
}
