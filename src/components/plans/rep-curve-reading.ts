import type { RepCurvePoint } from "@/server/types";
import { formatCount, plural } from "./format";

const ORDINALS = ["zeroth", "first", "second", "third", "fourth", "fifth", "sixth"];
/** A rep who adds less than this share of the best result is not worth hiring. */
const MEANINGFUL_SHARE = 0.03;

const describeGain = (gain: number) => (gain <= 0 ? "none" : formatCount(gain));

/**
 * Says in words where more reps stop helping.
 *
 * @param curve - One point per team size, smallest team first
 * @returns For example "A third rep adds 55 visits. A fourth adds none."
 */
export function readRepCurve(curve: readonly RepCurvePoint[]): string {
  if (curve.length === 0) return "";
  const mostVisits = Math.max(...curve.map((point) => point.visits));
  const gainAt = (index: number) => curve[index].visits - curve[index - 1].visits;
  let enough = 0;
  while (enough + 1 < curve.length && gainAt(enough + 1) >= mostVisits * MEANINGFUL_SHARE) enough += 1;

  const { reps, visits } = curve[enough];
  if (enough > 0 && enough + 1 >= curve.length) {
    const smallestGain = Math.min(...curve.slice(1).map((_, index) => gainAt(index + 1)));
    return `Every extra rep adds at least ${plural(smallestGain, "visit")}, all the way to ${reps} reps.`;
  }
  const first = enough === 0 ? `One rep makes ${plural(visits, "visit")}.` : `A ${ORDINALS[reps]} rep adds ${plural(gainAt(enough), "visit")}.`;
  if (enough + 1 >= curve.length) return first;
  return `${first} A ${ORDINALS[reps + 1]} adds ${describeGain(gainAt(enough + 1))}.`;
}
