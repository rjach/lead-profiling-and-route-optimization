import { cacheLife, cacheTag } from "next/cache";

import { CACHE_TAGS, READ_CACHE_LIFE } from "./cache-tags";
import { loadReps } from "./data/reps";
import type { RepView } from "./types";

// Cached reads for server components. Actions live in ./rep-actions.

/** @returns Every rep, oldest first, with planned and done visits across all plans */
export async function listReps(): Promise<RepView[]> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  cacheTag(CACHE_TAGS.reps, CACHE_TAGS.plans);
  return loadReps();
}
