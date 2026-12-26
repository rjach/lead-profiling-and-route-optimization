import { cacheLife, cacheTag } from "next/cache";

import { CACHE_TAGS, READ_CACHE_LIFE } from "./cache-tags";
import { loadLead, loadLeads, loadLeadSearchStatus, loadLeadSummary } from "./data/leads";
import type { LeadDetail, LeadSearchStatus, LeadSummary, LeadView } from "./types";

// Cached reads for server components. Actions live in ./lead-actions.

/** @returns Every lead with its score and distance from the office, most points first then nearest */
export async function listLeads(): Promise<LeadView[]> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  cacheTag(CACHE_TAGS.leads);
  return loadLeads();
}

/**
 * @param id - Lead id
 * @returns The lead plus every stop planned for it across plans, or null when there is no such lead
 */
export async function getLead(id: string): Promise<LeadDetail | null> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  cacheTag(CACHE_TAGS.leads, CACHE_TAGS.plans, CACHE_TAGS.reps);
  return loadLead(id);
}

/** @returns Lead counts: total, per band, with a phone, with known hours */
export async function getLeadSummary(): Promise<LeadSummary> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  cacheTag(CACHE_TAGS.leads);
  return loadLeadSummary();
}

/** @returns How many leads can be added without calling Google, and how many searches are still unrun */
export async function getLeadSearchStatus(): Promise<LeadSearchStatus> {
  "use cache";
  cacheLife(READ_CACHE_LIFE);
  cacheTag(CACHE_TAGS.leads);
  return loadLeadSearchStatus();
}
