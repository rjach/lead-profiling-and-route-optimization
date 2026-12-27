"use server";

import { updateTag } from "next/cache";
import { after } from "next/server";

import { teamTags } from "./cache-tags";
import * as followUps from "./data/follow-ups";
import * as events from "./notifications/events";
import type { TeamUser } from "@/lib/auth/config";

import { attempt, type ActionResult } from "./result";
import type { SetFollowUpInput } from "./types";

type Saved = ActionResult<{ id: string }>;

/** Runs a follow-up change and refreshes the team's follow-up caches when it worked. */
function refreshing(change: (user: TeamUser) => Promise<Saved>) {
  return async (user: TeamUser): Promise<Saved> => {
    const result = await change(user);
    if (result.ok) updateTag(teamTags(user.workspaceId).followUps);
    return result;
  };
}

/**
 * Book or reschedule a follow-up. Only admins change the schedule; the assigned rep is notified.
 *
 * @param input - `dueDate` is "YYYY-MM-DD", after today and within a year
 */
export async function setFollowUp(input: SetFollowUpInput): Promise<Saved> {
  const result = await attempt("save the follow-up", refreshing((user) => followUps.setFollowUp(input, user)));
  if (result.ok) after(() => events.followUpBooked(result.data.id));
  return result;
}

/** Close a follow-up, or open it again with `done` false. */
export async function setFollowUpDone(id: string, done: boolean): Promise<Saved> {
  return attempt("update the follow-up", refreshing((user) => followUps.setFollowUpDone(id, done, user)), "signed-in");
}

/** Remove a follow-up. */
export async function deleteFollowUp(id: string): Promise<Saved> {
  return attempt("remove the follow-up", refreshing((user) => followUps.deleteFollowUp(id, user)));
}
