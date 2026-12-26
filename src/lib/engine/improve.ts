import type { RouteContext } from "./context";
import { sumDays, type Draft } from "./draft";
import { randomIndex } from "./random";
import { DELAY_COST_KM_PER_DAY_POINT, regretInsert, type RegretStyle } from "./regret";
import { KM_EPSILON } from "./schedule";

const WHOLE_DAY_SHARE = 0.25;
// Rebuilds see each insertion cost off by up to a quarter either way. Without
// it the search repeats the same rebuilds and stalls after a few thousand rounds.
const COST_NOISE = 0.5;
const MIN_CLUSTER = 3;
const MAX_CLUSTER = 12;
const WEAK_DAY_CONTESTANTS = 3;
// Reading the clock costs more than a small round, so it is read in batches.
const ROUNDS_PER_CLOCK_CHECK = 16;

export type SearchLimits = {
  rng: () => number;
  /** `performance.now()` value at which to stop. */
  deadline: number;
  maxIterations: number;
};

/**
 * Ruin and recreate: tear out a cluster of nearby visits or a whole weak day,
 * rebuild by regret insertion, and keep the change only when it wins more
 * points, or the same points for fewer km. Changes the draft and pools in place.
 *
 * @param pools - Per rep, the territory's leads that are not in the draft
 * @returns The number of rounds run
 */
export function improveDraft(
  ctx: RouteContext,
  draft: Draft,
  pools: number[][],
  style: RegretStyle,
  limits: SearchLimits,
): number {
  const repCount = draft.repDays.length;
  if (repCount === 0) return 0;
  const jittered = { ...style, jitter: () => 1 + COST_NOISE * (limits.rng() - 0.5) };
  let rounds = 0;
  while (rounds < limits.maxIterations) {
    if (rounds % ROUNDS_PER_CLOCK_CHECK === 0 && performance.now() >= limits.deadline) break;
    improveOnce(ctx, draft, pools, randomIndex(limits.rng, repCount), jittered, limits.rng);
    rounds += 1;
  }
  return rounds;
}

function improveOnce(
  ctx: RouteContext,
  draft: Draft,
  pools: number[][],
  rep: number,
  style: RegretStyle,
  rng: () => number,
): void {
  // Territories do not share leads, so one rep's days can be judged alone.
  const days = draft.repDays[rep];
  const before = sumDays(ctx, draft, days);
  const savedRoutes = days.map((day) => draft.routes[day]);
  // Work on copies: insertion edits routes in place, and a rejected round
  // must be able to put the saved arrays back untouched.
  for (const day of days) draft.routes[day] = [...draft.routes[day]];
  const removed = rng() < WHOLE_DAY_SHARE ? ruinWeakDay(ctx, draft, days, rng) : ruinCluster(ctx, draft, days, rng);
  if (removed.length === 0) return;
  const leftover = regretInsert(ctx, draft, [...pools[rep], ...removed], days, style);
  const after = sumDays(ctx, draft, days);
  if (isBetter(after, before)) {
    pools[rep] = leftover;
    return;
  }
  days.forEach((day, index) => (draft.routes[day] = savedRoutes[index]));
}

type Sum = ReturnType<typeof sumDays>;

/** More points wins. On equal points, fewer km wins, with a small charge for seeing strong leads late. */
function isBetter(after: Sum, before: Sum): boolean {
  if (after.points !== before.points) return after.points > before.points;
  const saved = before.km - after.km + DELAY_COST_KM_PER_DAY_POINT * (before.delay - after.delay);
  return saved > KM_EPSILON;
}

/** Empties the weakest of a few randomly drawn days. */
function ruinWeakDay(ctx: RouteContext, draft: Draft, days: number[], rng: () => number): number[] {
  const busyDays = days.filter((day) => draft.routes[day].length > 0);
  if (busyDays.length === 0) return [];
  let weakest = busyDays[randomIndex(rng, busyDays.length)];
  for (let draw = 1; draw < WEAK_DAY_CONTESTANTS; draw += 1) {
    const other = busyDays[randomIndex(rng, busyDays.length)];
    if (dayPoints(ctx, draft, other) < dayPoints(ctx, draft, weakest)) weakest = other;
  }
  const removed = draft.routes[weakest];
  draft.routes[weakest] = [];
  return removed;
}

/** Removes a random visit and its nearest neighbours, wherever in the rep's horizon they sit. */
function ruinCluster(ctx: RouteContext, draft: Draft, days: number[], rng: () => number): number[] {
  const placed = days.flatMap((day) => draft.routes[day]);
  if (placed.length === 0) return [];
  const centre = placed[randomIndex(rng, placed.length)];
  const wanted = MIN_CLUSTER + randomIndex(rng, MAX_CLUSTER - MIN_CLUSTER + 1);
  const nearest = placed
    .sort((a, b) => ctx.km[centre * ctx.size + a] - ctx.km[centre * ctx.size + b] || a - b)
    .slice(0, wanted);
  const removed = new Set(nearest);
  for (const day of days) draft.routes[day] = draft.routes[day].filter((node) => !removed.has(node));
  return nearest;
}

function dayPoints(ctx: RouteContext, draft: Draft, day: number): number {
  return draft.routes[day].reduce((sum, node) => sum + ctx.points[node], 0);
}
