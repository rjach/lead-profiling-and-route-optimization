import { z } from "zod";

import { resolveRole } from "@/lib/auth/roles";
import { db } from "@/lib/db";
import { REP_COLORS } from "@/components/ui/rep-colors";

import { isObjectId } from "../dates";
import { fail, failFromZod, ok, type ActionResult } from "../result";
import type { PendingInviteView } from "../types";
import { findUserById, type UserRecord } from "./users";

const CLOSED = "This invite is no longer open. The admin may have withdrawn it.";

const inviteSchema = z.object({
  email: z
    .string("Enter the rep's email address.")
    .trim()
    .toLowerCase()
    .min(1, "Enter the rep's email address.")
    .max(254, "That email address is too long.")
    .pipe(z.email("Enter an email address like aarav@nepaworks.com.")),
});

/** Who sends an invite. */
export type Inviter = { id: string; name: string; workspaceId: string };

/** What an answered invite changed, for the action to tell people and refresh pages. */
export type InviteAnswer = {
  accepted: boolean;
  workspaceId: string;
  /** The invitee's account as it is now. */
  user: UserRecord;
  inviterId: string;
};

/** A sent invite, for the action to notify the invitee. */
export type SentInvite = { id: string; userId: string; email: string; name: string; teamName: string };

function emailError(message: string) {
  return fail(message, "invalid", { email: message });
}

/** @returns True when a team holds reps, leads or plans, which joining another team would strand */
export async function teamHasWork(workspaceId: string): Promise<boolean> {
  const [reps, leads, plans] = await Promise.all([
    db.salesRep.count({ where: { workspaceId } }),
    db.lead.count({ where: { workspaceId } }),
    db.plan.count({ where: { workspaceId } }),
  ]);
  return reps + leads + plans > 0;
}

/** Why an account cannot join, said to the admin inviting or to the person answering. */
const BLOCKED = {
  sameTeam: { admin: "This person is already on your team.", invitee: "You are already on this team." },
  otherTeam: { admin: "This person is already a rep on another team.", invitee: "You are already a rep on another team." },
  ownTeam: {
    admin: "This person runs their own team in Rounds, with reps, leads or plans. They need another email to join yours.",
    invitee: "You run your own team in Rounds, with reps, leads or plans. Sign up with another email to join this one.",
  },
} as const;

/**
 * Why this account cannot join the team, or null when it can. An admin may join only while their
 * own team is empty, because Rounds keeps one team per account.
 */
async function whyCannotJoin(user: UserRecord, workspaceId: string): Promise<keyof typeof BLOCKED | null> {
  if (user.workspaceId === workspaceId && user.repId) return "sameTeam";
  if (user.role === "REP" && user.repId) return "otherTeam";
  const ownTeam = user.role === "ADMIN" && user.workspaceId && user.workspaceId !== workspaceId ? user.workspaceId : null;
  if (ownTeam && (await teamHasWork(ownTeam))) return "ownTeam";
  return null;
}

/**
 * Invites an existing Rounds account to the team as a sales rep. Only accounts that exist can be
 * invited: the person answers from their own inbox, signed in as themselves.
 *
 * @returns The invite, or an `email` field error saying why it cannot be sent
 */
export async function inviteRep(inviter: Inviter, input: unknown): Promise<ActionResult<SentInvite>> {
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { email } = parsed.data;
  const found = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (!found) {
    return emailError(`No one uses Rounds with ${email} yet. Ask them to sign up with this email, then invite them again.`);
  }
  if (found.id === inviter.id) return emailError("That is your own email. Invite the rep's email instead.");
  const user = await findUserById(found.id);
  if (!user) return emailError("That account was just removed. Check the email and try again.");
  const blocked = await whyCannotJoin(user, inviter.workspaceId);
  if (blocked) return emailError(BLOCKED[blocked].admin);

  const waiting = await db.repInvite.count({ where: { workspaceId: inviter.workspaceId, userId: user.id, status: "PENDING" } });
  if (waiting > 0) return emailError("You already invited this person. Their answer shows up here when they reply.");

  const [invite, team] = await Promise.all([
    db.repInvite.create({ data: { workspaceId: inviter.workspaceId, invitedById: inviter.id, userId: user.id, email } }),
    db.workspace.findUnique({ where: { id: inviter.workspaceId }, select: { name: true } }),
  ]);
  return ok({ id: invite.id, userId: user.id, email, name: user.name, teamName: team?.name ?? "A team" });
}

/** @returns The team's unanswered invites, newest first */
export async function loadPendingInvites(workspaceId: string): Promise<PendingInviteView[]> {
  const invites = await db.repInvite.findMany({ where: { workspaceId, status: "PENDING" }, orderBy: { createdAt: "desc" } });
  if (invites.length === 0) return [];
  const users = await db.user.findMany({ where: { id: { in: invites.map((invite) => invite.userId) } }, select: { id: true, name: true } });
  const names = new Map(users.map((user) => [user.id, user.name]));
  return invites.map((invite) => ({
    id: invite.id,
    email: invite.email,
    name: names.get(invite.userId) ?? invite.email,
    createdAt: invite.createdAt.toISOString(),
  }));
}

/**
 * Withdraws an unanswered invite. The person's inbox then shows it as withdrawn.
 *
 * @returns The invited account, so its open tabs can be told
 */
export async function cancelInvite(workspaceId: string, inviteId: unknown): Promise<ActionResult<{ userId: string }>> {
  if (!isObjectId(inviteId)) return fail("That invite no longer exists.", "not_found");
  const invite = await db.repInvite.findFirst({ where: { id: inviteId, workspaceId, status: "PENDING" }, select: { userId: true } });
  if (!invite) return fail("That invite was already answered or withdrawn.", "not_found");
  await db.repInvite.update({ where: { id: inviteId }, data: { status: "CANCELLED", respondedAt: new Date() } });
  return ok({ userId: invite.userId });
}

/** The first palette colour nobody on the team uses yet, so a new rep stands out on the map. */
async function freeColor(workspaceId: string): Promise<string> {
  const used = new Set((await db.salesRep.findMany({ where: { workspaceId }, select: { color: true } })).map((rep) => rep.color));
  return (REP_COLORS.find((color) => !used.has(color.hex)) ?? REP_COLORS[used.size % REP_COLORS.length]).hex;
}

/**
 * Makes the person a rep on the inviting team: a rep record named after their account, and the
 * account moved to that team. An admin's own empty team is deleted, since it can no longer be used.
 */
async function joinTeam(user: UserRecord, workspaceId: string): Promise<void> {
  const rep = await db.salesRep.create({
    data: { workspaceId, name: user.name, color: await freeColor(workspaceId), active: true },
  });
  await db.user.update({ where: { id: user.id }, data: { role: "REP", repId: rep.id, workspaceId } });
  const ownTeam = resolveRole(user.role) === "ADMIN" ? user.workspaceId : null;
  if (ownTeam && ownTeam !== workspaceId) await db.workspace.delete({ where: { id: ownTeam } }).catch(() => undefined);
  // Other teams asking the same person can no longer be joined.
  await db.repInvite.updateMany({
    where: { userId: user.id, status: "PENDING" },
    data: { status: "CANCELLED", respondedAt: new Date() },
  });
}

/**
 * Accepts or declines an invite, as the person it was sent to.
 *
 * @returns What changed, or a failure when the invite is closed or the account cannot join
 */
export async function answerInvite(userId: string, inviteId: unknown, accept: boolean): Promise<ActionResult<InviteAnswer>> {
  if (!isObjectId(inviteId)) return fail(CLOSED, "not_found");
  const [invite, user] = await Promise.all([
    db.repInvite.findFirst({ where: { id: inviteId, userId, status: "PENDING" } }),
    findUserById(userId),
  ]);
  if (!invite || !user) return fail(CLOSED, "not_found");
  if (accept) {
    const blocked = await whyCannotJoin(user, invite.workspaceId);
    if (blocked) return fail(BLOCKED[blocked].invitee, "invalid");
  }
  // Claimed in one write, so a double tap or a second tab cannot join twice.
  const claimed = await db.repInvite.updateMany({
    where: { id: inviteId, status: "PENDING" },
    data: { status: accept ? "ACCEPTED" : "DECLINED", respondedAt: new Date() },
  });
  if (claimed.count === 0) return fail(CLOSED, "not_found");
  if (accept) {
    try {
      await joinTeam(user, invite.workspaceId);
    } catch (error) {
      // Reopen it, so the person can try again rather than being stuck half joined.
      await db.repInvite.update({ where: { id: inviteId }, data: { status: "PENDING", respondedAt: null } });
      throw error;
    }
  }
  const now = (await findUserById(userId)) ?? user;
  return ok({ accepted: accept, workspaceId: invite.workspaceId, user: now, inviterId: invite.invitedById });
}
