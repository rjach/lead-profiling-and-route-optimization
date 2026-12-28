"use server";

import { updateTag } from "next/cache";

import { teamTags } from "./cache-tags";
import * as access from "./data/rep-access";
import * as reps from "./data/reps";
import { attempt, type ActionResult } from "./result";
import type { NewRepInput, NewRepLogin, RepAccessInput, RepInput } from "./types";

/** Runs a rep change for the caller's team and refreshes the team's rep caches when it worked. */
function refreshingReps<T>(task: string, change: (workspaceId: string) => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  return attempt(task, async ({ workspaceId }) => {
    const result = await change(workspaceId);
    if (result.ok) updateTag(teamTags(workspaceId).reps);
    return result;
  });
}

/**
 * Add a rep with a login of their own. The admin passes the email and password on to the rep, who
 * signs in and is on the team at once. Admins only.
 *
 * @returns The new rep and their sign-in email, or field errors keyed by `name`, `phone`, `email`, `password`
 */
export async function addRepWithLogin(input: NewRepInput): Promise<ActionResult<NewRepLogin>> {
  return refreshingReps("add the rep", (workspaceId) => access.createRepWithLogin(workspaceId, input));
}

/**
 * Change a rep's name, phone and colour.
 *
 * @returns The rep's id, or field errors keyed by `name`, `phone`, `color`
 */
export async function updateRep(id: string, input: RepInput): Promise<ActionResult<{ id: string }>> {
  return refreshingReps("save the rep", (workspaceId) => reps.updateRep(workspaceId, id, input));
}

/** Switch a rep on or off. An inactive rep cannot be put on a new plan and gets no visits in a replan. */
export async function setRepActive(id: string, active: boolean): Promise<ActionResult<{ id: string }>> {
  return refreshingReps("update the rep", (workspaceId) => reps.setRepActive(workspaceId, id, active));
}

/** Delete a rep. Plans they were on keep their routes and show "Removed rep". */
export async function deleteRep(id: string): Promise<ActionResult<{ id: string }>> {
  return refreshingReps("delete the rep", (workspaceId) => reps.deleteRep(workspaceId, id));
}

/**
 * Give a rep a login for their phone. Admins only.
 *
 * @param input - The rep, the email they sign in with, and a password of 10+ characters. The
 *   password may be left out when the email already has an unlinked account, which is linked instead.
 * @returns The email, and whether an existing account was linked, or field errors keyed by `email`, `password`
 */
export async function grantRepAccess(input: RepAccessInput): Promise<ActionResult<{ email: string; linked: boolean }>> {
  return refreshingReps("give the rep app access", (workspaceId) => access.grantRepAccess(workspaceId, input));
}

/** Set a new password for a rep's login and sign them out everywhere. Admins only. */
export async function resetRepPassword(repId: string, password: string): Promise<ActionResult<{ id: string }>> {
  return refreshingReps("reset the password", (workspaceId) => access.resetRepPassword(workspaceId, repId, password));
}

/** Remove a rep's login. Their routes and visits stay. Admins only. */
export async function revokeRepAccess(repId: string): Promise<ActionResult<{ id: string }>> {
  return refreshingReps("remove the app access", (workspaceId) => access.revokeRepAccess(workspaceId, repId));
}
