/**
 * Tags on cached reads. An action calls `updateTag` with the tags of
 * everything its write can change. A route handler calls
 * `revalidateTag(tag, { expire: 0 })`, because `updateTag` only works in actions.
 *
 * - `leads`: lead list, detail, summary, search status, and the leads inside a plan
 * - `reps`: rep list, and the rep names and colours on the plan list and inside a plan
 * - `plans`: plan list, overview, and the visit counts on reps and leads
 * - `followUps`: the open follow-ups
 * - `planTag(id)`: one plan's full view
 */
export const CACHE_TAGS = {
  leads: "leads",
  reps: "reps",
  plans: "plans",
  followUps: "follow-ups",
} as const;

/** @returns The tag for one plan's full view */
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
