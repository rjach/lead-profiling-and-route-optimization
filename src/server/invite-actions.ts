"use server";

import { updateTag } from "next/cache";
import { after } from "next/server";

import { teamTags } from "./cache-tags";
import * as invites from "./data/rep-invites";
import { listAdminIds } from "./data/users";
import { publishLive } from "./live";
import { notify } from "./notifications/events";
import { attempt, attemptAsAccount, ok, type ActionResult } from "./result";
import { startSession } from "./session";

/** Tells every admin's open tabs that the team's reps or invites changed. */
async function pingAdmins(workspaceId: string): Promise<void> {
  await publishLive(await listAdminIds(workspaceId), { type: "team" });
}

/**
 * Invite someone who already uses Rounds to join the team as a sales rep. Admins only. The
 * invite lands in their inbox at once, where they accept or decline it.
 *
 * @param email - The email they signed up with
 * @returns Who was invited, or an `email` field error, such as no account using that email
 */
export async function inviteRep(email: string): Promise<ActionResult<{ email: string; name: string }>> {
  return attempt("send the invite", async (user) => {
    const sent = await invites.inviteRep({ id: user.id, name: user.name, workspaceId: user.workspaceId }, { email });
    if (!sent.ok) return sent;
    const invite = sent.data;
    updateTag(teamTags(user.workspaceId).reps);
    after(async () => {
      await notify(
        [invite.userId],
        {
          title: `${invite.teamName} invited you`,
          body: `${user.name} wants you on the team as a sales rep. Accept to get your daily routes here.`,
          url: "/notifications",
          inviteId: invite.id,
        },
        { tag: `invite-${invite.id}` },
      ).catch((error: unknown) => console.error("Could not deliver the invite:", error));
      await pingAdmins(user.workspaceId);
    });
    return ok({ email: invite.email, name: invite.name });
  });
}

/** Withdraw an unanswered invite. Admins only. */
export async function cancelRepInvite(inviteId: string): Promise<ActionResult<{ id: string }>> {
  return attempt("withdraw the invite", async ({ workspaceId }) => {
    const cancelled = await invites.cancelInvite(workspaceId, inviteId);
    if (!cancelled.ok) return cancelled;
    updateTag(teamTags(workspaceId).reps);
    // Their inbox swaps Accept and Decline for "No longer open", and other admins' lists update.
    after(async () => {
      await publishLive([cancelled.data.userId], { type: "team" });
      await pingAdmins(workspaceId);
    });
    return ok({ id: inviteId });
  });
}

/**
 * Accept or decline a team invite, as the person invited. Accepting makes this account a rep on
 * that team and signs it in again with its new role.
 */
export async function answerRepInvite(inviteId: string, accept: boolean): Promise<ActionResult<{ accepted: boolean }>> {
  return attemptAsAccount("answer the invite", async (user) => {
    const answered = await invites.answerInvite(user.id, inviteId, accept);
    if (!answered.ok) return answered;
    const { workspaceId, user: account, accepted } = answered.data;
    // The session token carries the role the proxy routes by, so a new rep needs a new one.
    if (accepted) await startSession(account);
    updateTag(teamTags(workspaceId).reps);
    // The notification itself reaches the admins' open tabs, so their reps list refreshes too.
    after(async () => {
      await notify(
        await listAdminIds(workspaceId),
        accepted
          ? { title: `${account.name} joined your team`, body: "They are on your reps list now. Put them on a plan to give them routes.", url: "/reps" }
          : { title: `${account.name} declined your invite`, body: "You can invite them again from the Reps screen.", url: "/reps" },
        { kind: "TEAM_CHANGES" },
      ).catch((error: unknown) => console.error("Could not tell the admins about the answer:", error));
    });
    return ok({ accepted });
  });
}
