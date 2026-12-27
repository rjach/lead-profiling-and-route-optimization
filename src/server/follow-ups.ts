import { cacheLife, cacheTag } from "next/cache";

import { CACHE_TAGS, READ_CACHE_LIFE } from "./cache-tags";
import { loadFollowUps } from "./data/follow-ups";
import type { FollowUpView } from "./types";

/** @returns Every open follow-up, earliest first */
export async function getFollowUps(): Promise<FollowUpView[]> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  cacheTag(CACHE_TAGS.followUps, CACHE_TAGS.leads, CACHE_TAGS.reps);
  return loadFollowUps();
}
