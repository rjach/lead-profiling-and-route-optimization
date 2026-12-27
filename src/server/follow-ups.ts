import { cacheLife, cacheTag } from "next/cache";

import { READ_CACHE_LIFE, teamTags } from "./cache-tags";
import { loadFollowUps } from "./data/follow-ups";
import type { FollowUpView } from "./types";

/** @returns The team's open follow-ups, earliest first */
export async function getFollowUps(workspaceId: string): Promise<FollowUpView[]> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  const tags = teamTags(workspaceId);
  cacheTag(tags.followUps, tags.leads, tags.reps);
  return loadFollowUps(workspaceId);
}

/** @returns One rep's open follow-ups, earliest first, so a rep's phone never receives anyone else's */
export async function getRepFollowUps(workspaceId: string, repId: string): Promise<FollowUpView[]> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  const tags = teamTags(workspaceId);
  cacheTag(tags.followUps, tags.leads, tags.reps);
  return loadFollowUps(workspaceId, repId);
}
