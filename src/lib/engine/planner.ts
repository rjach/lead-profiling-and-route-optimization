import { assemblePlan } from "./assemble";
import { baselineDraft } from "./baseline";
import { ceilingPoints } from "./ceiling";
import { allDays, createDraft, sumDays } from "./draft";
import { finishDraft } from "./finish";
import { improveDraft } from "./improve";
import { preparePlan } from "./prepare";
import { mulberry32 } from "./random";
import { regretInsert } from "./regret";
import { cutTerritories } from "./territories";
import type { PlanInput, PlanResult } from "./types";

const DEFAULT_TIME_BUDGET_MS = 2500;
const DEFAULT_SEED = 1;
/**
 * The search is stopped by this count before the clock on ordinary hardware,
 * which is what makes a plan repeatable: a clock never stops twice at the
 * same round. Gains past this many rounds measured under 2 percent of km.
 */
const DEFAULT_MAX_ITERATIONS = 6000;

/**
 * Decide which rep visits which lead on which date, in what order and when.
 *
 * Leads are scored and split into one wedge per rep, drafted over the whole
 * horizon by regret insertion, improved by ruin and recreate until the time
 * budget or `maxIterations` runs out, then ordered within each day.
 *
 * @returns A route day for every rep and date, the leads left out with the
 *   reason, and totals including the naive baseline and the points ceiling.
 *   The same input and seed give the same plan whenever `maxIterations`
 *   (default 6000) ends the search before `timeBudgetMs` (default 2500) does.
 */
export function buildPlan(input: PlanInput): PlanResult {
  const started = performance.now();
  const { reps, dates, timeBudgetMs = DEFAULT_TIME_BUDGET_MS, seed = DEFAULT_SEED } = input;
  const prepared = preparePlan(input);
  const { ctx, reachable } = prepared;
  const draft = createDraft(reps.length, prepared.weekdays);
  const style = { slotsAreScarce: reps.length * dates.length * ctx.maxStops < reachable.length };
  const territories = cutTerritories(ctx, input.office, reachable, reps.length);
  const pools = territories.map((nodes, rep) => regretInsert(ctx, draft, nodes, draft.repDays[rep], style));
  improveDraft(ctx, draft, pools, style, {
    rng: mulberry32(seed),
    deadline: started + timeBudgetMs,
    maxIterations: input.maxIterations ?? DEFAULT_MAX_ITERATIONS,
  });
  finishDraft(ctx, draft, pools.flat());
  const baseline = baselineDraft(prepared, reps.length);
  return assemblePlan(prepared, draft, reps, dates, {
    ceilingPoints: ceilingPoints(reachable.map((node) => ctx.leads[node - 1]), reps.length, dates.length, input.rules),
    baseline: sumDays(ctx, baseline, allDays(baseline)),
  });
}
