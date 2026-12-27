import { db } from "@/lib/db";

import { isObjectId } from "../dates";
import type { OfficeView } from "../types";

/** A team as the app sees it. `office` is null until the admin sets it in Settings. */
export type WorkspaceView = { id: string; name: string; office: OfficeView | null };

const MAX_TEAM_NAME_LENGTH = 60;

/**
 * The name a new team gets, from the admin's own name, e.g. "Asha's team".
 *
 * @param ownerName - The name the admin signed up with
 */
export function defaultTeamName(ownerName: string): string {
  const first = ownerName.trim().split(/\s+/)[0];
  return first ? `${first}'s team`.slice(0, MAX_TEAM_NAME_LENGTH) : "My team";
}

/** Creates an empty team: no office, leads, reps or plans. */
export async function createWorkspace(name: string): Promise<WorkspaceView> {
  const workspace = await db.workspace.create({ data: { name: name.slice(0, MAX_TEAM_NAME_LENGTH) } });
  return { id: workspace.id, name: workspace.name, office: null };
}

/** @returns The team, or null when the id matches none */
export async function loadWorkspace(id: string): Promise<WorkspaceView | null> {
  if (!isObjectId(id)) return null;
  const workspace = await db.workspace.findUnique({ where: { id } });
  if (!workspace) return null;
  return { id: workspace.id, name: workspace.name, office: workspace.office ?? null };
}

/**
 * Moves the team's office. Existing plans keep the office they were built from; leads are
 * measured from the new pin at once.
 */
export async function saveWorkspaceOffice(id: string, office: OfficeView): Promise<WorkspaceView> {
  const workspace = await db.workspace.update({ where: { id }, data: { office } });
  return { id: workspace.id, name: workspace.name, office: workspace.office ?? null };
}

/**
 * Gives an account made before teams existed a team of its own, so it starts empty like any new
 * sign-up. Only the first concurrent request creates it: the update is conditional on the field
 * still being unset.
 *
 * @returns The team the account belongs to now
 */
export async function ensureUserWorkspace(userId: string, ownerName: string): Promise<string> {
  const workspace = await createWorkspace(defaultTeamName(ownerName));
  const claimed = await db.user.updateMany({
    // Prisma on Mongo tells an unset field apart from a null one, so both are matched.
    where: { id: userId, OR: [{ workspaceId: null }, { workspaceId: { isSet: false } }] },
    data: { workspaceId: workspace.id },
  });
  if (claimed.count === 1) return workspace.id;
  // Another request got there first: drop the spare team and use the stored one.
  await db.workspace.delete({ where: { id: workspace.id } });
  const user = await db.user.findUnique({ where: { id: userId }, select: { workspaceId: true } });
  if (!user?.workspaceId) throw new Error(`Could not give account ${userId} a team: the account was not found.`);
  return user.workspaceId;
}

/** What a team without an office is told when it tries to search or plan. */
export const NO_OFFICE = "Set your office in Settings first. Rounds searches for leads and starts routes from it.";

/** @returns The team's office, or null until it is set */
export async function loadOffice(workspaceId: string): Promise<OfficeView | null> {
  return (await loadWorkspace(workspaceId))?.office ?? null;
}
