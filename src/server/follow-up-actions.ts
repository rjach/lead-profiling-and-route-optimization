"use server";

import { updateTag } from "next/cache";

import { CACHE_TAGS } from "./cache-tags";
import * as followUps from "./data/follow-ups";
import { attempt, type ActionResult } from "./result";
import type { SetFollowUpInput } from "./types";

type Saved = ActionResult<{ id: string }>;

async function change(task: string, work: () => Promise<Saved>): Promise<Saved> {
  const result = await attempt(task, work);
  if (result.ok) updateTag(CACHE_TAGS.followUps);
  return result;
}

/**
 * Book a follow-up with a lead, or move the one it already has.
 *
 * @param input - `dueDate` is "YYYY-MM-DD", after today and within a year
 */
export async function setFollowUp(input: SetFollowUpInput): Promise<Saved> {
  return change("save the follow-up", () => followUps.setFollowUp(input));
}

/** Close a follow-up, or open it again with `done` false. */
export async function setFollowUpDone(id: string, done: boolean): Promise<Saved> {
  return change("update the follow-up", () => followUps.setFollowUpDone(id, done));
}

/** Remove a follow-up. */
export async function deleteFollowUp(id: string): Promise<Saved> {
  return change("remove the follow-up", () => followUps.deleteFollowUp(id));
}
