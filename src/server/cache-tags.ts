/**
 * Tags on cached reads. Every tag names one team, so a write in one team never refreshes, and
 * never serves, another team's cache. An action calls `updateTag` with the tags of everything its
 * write can change. A route handler calls `revalidateTag(tag, { expire: 0 })`, because `updateTag`
 * only works in actions.
 *
 * - `leads`: lead list, detail, summary, search status, and the leads inside a plan
 * - `reps`: rep list, and the rep names and colours on the plan list and inside a plan
 * - `plans`: plan list, overview, and the visit counts on reps and leads
 * - `followUps`: the open follow-ups
 * - `team`: the team's name and office
 * - `planTag(id)`: one plan's full view
 */
export function teamTags(workspaceId: string) {
  return {
    leads: `leads:${workspaceId}`,
    reps: `reps:${workspaceId}`,
    plans: `plans:${workspaceId}`,
    followUps: `follow-ups:${workspaceId}`,
    team: `team:${workspaceId}`,
  } as const;
}

/** @returns The tag for one plan's full view. Plan ids are unique across teams. */
export function planTag(planId: string): string {
  return `plan:${planId}`;
}

/**
 * Lifetime of cached reads. Tags keep them fresh after every action, so this
 * only bounds how long a write made outside the app (a script)
 * stays unseen.
 */
export const READ_CACHE_LIFE = "minutes";

/** The rep curve costs seconds to build and only changes when leads do. */
export const CURVE_CACHE_LIFE = "days";
