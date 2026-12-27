import { cacheLife, cacheTag } from "next/cache";

import { READ_CACHE_LIFE, teamTags } from "./cache-tags";
import { loadLead, loadLeads, loadLeadSearchStatus, loadLeadSummary } from "./data/leads";
import type { LeadDetail, LeadSearchStatus, LeadSummary, LeadView } from "./types";

// Cached reads for server components, one cache entry per team. Actions live in ./lead-actions.

/** @returns The team's leads with score and distance from its office, most points first then nearest */
export async function listLeads(workspaceId: string): Promise<LeadView[]> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  const tags = teamTags(workspaceId);
  cacheTag(tags.leads, tags.team);
  return loadLeads(workspaceId);
}

/**
 * @param id - Lead id
 * @returns The lead plus every stop planned for it across plans, or null when the team has no such lead
 */
export async function getLead(workspaceId: string, id: string): Promise<LeadDetail | null> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  const tags = teamTags(workspaceId);
  cacheTag(tags.leads, tags.plans, tags.reps, tags.team);
  return loadLead(workspaceId, id);
}

/** @returns Lead counts: total, per band, with a phone, with known hours */
export async function getLeadSummary(workspaceId: string): Promise<LeadSummary> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  const tags = teamTags(workspaceId);
  cacheTag(tags.leads, tags.team);
  return loadLeadSummary(workspaceId);
}

/** @returns How many leads can be added without calling Google, and how many searches are still unrun */
export async function getLeadSearchStatus(workspaceId: string): Promise<LeadSearchStatus> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  const tags = teamTags(workspaceId);
  cacheTag(tags.leads, tags.team);
  return loadLeadSearchStatus(workspaceId);
}
