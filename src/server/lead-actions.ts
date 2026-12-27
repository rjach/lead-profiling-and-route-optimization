"use server";

import { updateTag } from "next/cache";

import type { FindMoreLeadsResult } from "@/lib/leads/find-more-leads";

import { teamTags } from "./cache-tags";
import { runFindMoreLeads } from "./data/leads";
import { attempt, type ActionResult } from "./result";

/**
 * Add up to `count` new leads, from stored places first and then from new Google searches.
 *
 * @param count - A whole number from 1 to 200
 * @returns What was added and why the search stopped. Fails with reason "busy"
 *   when another search is running.
 */
export async function findMoreLeadsAction(count: number): Promise<ActionResult<FindMoreLeadsResult>> {
  return attempt("search for leads", async ({ workspaceId }) => {
    try {
      return await runFindMoreLeads(workspaceId, count);
    } finally {
      // A search that fails midway can still have added leads, so the tag is updated either way.
      updateTag(teamTags(workspaceId).leads);
    }
  });
}
