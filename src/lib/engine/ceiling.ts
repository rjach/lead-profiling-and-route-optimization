import { isWorthVisiting } from "./scoring";
import type { PlanRules, ScoredLead } from "./types";

/**
 * The most points any plan could reach: every visit slot filled with the
 * strongest leads, ignoring distance and opening hours between stops.
 *
 * @param scoredLeads - Leads that can each be reached on their own. LOW leads are ignored.
 * @returns Sum of the top (reps × days × maxStopsPerDay) points
 */
export function ceilingPoints(
  scoredLeads: ScoredLead[],
  repCount: number,
  dayCount: number,
  rules: PlanRules,
): number {
  const slots = repCount * dayCount * rules.maxStopsPerDay;
  return scoredLeads
    .filter(isWorthVisiting)
    .map((lead) => lead.score.points)
    .sort((a, b) => b - a)
    .slice(0, slots)
    .reduce((sum, points) => sum + points, 0);
}
