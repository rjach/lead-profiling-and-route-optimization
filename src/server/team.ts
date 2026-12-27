import { cacheLife, cacheTag } from "next/cache";

import { READ_CACHE_LIFE, teamTags } from "./cache-tags";
import { loadWorkspace, type WorkspaceView } from "./data/workspaces";

/** @returns The team's name and office, or null when there is no such team */
export async function getTeam(workspaceId: string): Promise<WorkspaceView | null> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  cacheTag(teamTags(workspaceId).team);
  return loadWorkspace(workspaceId);
}
