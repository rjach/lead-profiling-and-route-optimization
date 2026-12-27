import { cacheLife, cacheTag } from "next/cache";

import { READ_CACHE_LIFE, teamTags } from "./cache-tags";
import { loadPendingInvites } from "./data/rep-invites";
import { loadReps } from "./data/reps";
import type { PendingInviteView, RepView } from "./types";

// Cached reads for server components, one cache entry per team. Actions live in ./rep-actions.

/** @returns The team's reps, oldest first, with planned and done visits across all plans */
export async function listReps(workspaceId: string): Promise<RepView[]> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  const tags = teamTags(workspaceId);
  cacheTag(tags.reps, tags.plans);
  return loadReps(workspaceId);
}

/** @returns The team's unanswered rep invites, newest first */
export async function listPendingInvites(workspaceId: string): Promise<PendingInviteView[]> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  cacheTag(teamTags(workspaceId).reps);
  return loadPendingInvites(workspaceId);
}
