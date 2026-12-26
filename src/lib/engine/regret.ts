import type { RouteContext } from "./context";
import type { Draft } from "./draft";
import { bestInsertion } from "./schedule";

/** Stands in for the regret of a lead with one place left: it must go first. */
const ONLY_OPTION_REGRET_KM = 1000;
/** Larger than any regret, so a lead with more points always goes first. */
const POINTS_TIER_WEIGHT = 1e6;
/**
 * Km of pretend cost per day of delay, per point. Small against real
 * distances, so it only decides near-ties, and it pulls strong leads harder.
 */
export const DELAY_COST_KM_PER_DAY_POINT = 0.002;
const NOWHERE = -1;

export type RegretStyle = {
  /**
   * True when there are more leads than slots. Leads are then placed in
   * strict points order, cheapest first, so no slot goes to a weaker lead
   * while a stronger one is left out.
   */
  slotsAreScarce: boolean;
  /** Optional multiplier near 1 for each insertion cost. Varies rebuilds so the search does not repeat itself. */
  jitter?: () => number;
};

type Table = {
  nodes: number[];
  days: number[];
  /** Cheapest insertion cost per candidate and day, Infinity when it does not fit. */
  cost: Float64Array;
  position: Int32Array;
  waiting: boolean[];
};

/**
 * Regret insertion: keep placing the lead that would lose the most by
 * waiting, each at its cheapest feasible spot among the given days.
 *
 * @param candidates - Nodes not yet in the draft
 * @param days - Day slots the candidates may go to
 * @returns The candidates that fitted nowhere
 */
export function regretInsert(
  ctx: RouteContext,
  draft: Draft,
  candidates: number[],
  days: number[],
  style: RegretStyle,
): number[] {
  const table = createTable(ctx, draft, candidates, days, style);
  for (;;) {
    const pick = pickNext(ctx, table, style);
    if (pick.row === NOWHERE) break;
    const day = days[pick.column];
    const at = table.position[pick.row * days.length + pick.column];
    draft.routes[day].splice(at, 0, candidates[pick.row]);
    table.waiting[pick.row] = false;
    // Only the day that changed can have new costs.
    for (let row = 0; row < candidates.length; row += 1) {
      if (table.waiting[row]) fillCell(ctx, draft, table, row, pick.column, style);
    }
  }
  return candidates.filter((_, row) => table.waiting[row]);
}

function createTable(
  ctx: RouteContext,
  draft: Draft,
  nodes: number[],
  days: number[],
  style: RegretStyle,
): Table {
  const table: Table = {
    nodes,
    days,
    cost: new Float64Array(nodes.length * days.length),
    position: new Int32Array(nodes.length * days.length),
    waiting: nodes.map(() => true),
  };
  for (let row = 0; row < nodes.length; row += 1) {
    for (let column = 0; column < days.length; column += 1) fillCell(ctx, draft, table, row, column, style);
  }
  return table;
}

function fillCell(
  ctx: RouteContext,
  draft: Draft,
  table: Table,
  row: number,
  column: number,
  style: RegretStyle,
): void {
  const day = table.days[column];
  const node = table.nodes[row];
  const cell = row * table.days.length + column;
  const insertion = bestInsertion(ctx, draft.dayWeekday[day], draft.routes[day], node);
  if (insertion === null) {
    table.cost[cell] = Infinity;
    return;
  }
  const delayCost = DELAY_COST_KM_PER_DAY_POINT * draft.dayDateIndex[day] * ctx.points[node];
  table.cost[cell] = insertion.addedKm * (style.jitter ? style.jitter() : 1) + delayCost;
  table.position[cell] = insertion.position;
}

function pickNext(ctx: RouteContext, table: Table, style: RegretStyle): { row: number; column: number } {
  const pick = { row: NOWHERE, column: NOWHERE, priority: -Infinity };
  const columns = table.days.length;
  for (let row = 0; row < table.nodes.length; row += 1) {
    if (!table.waiting[row]) continue;
    let best = Infinity;
    let second = Infinity;
    let bestColumn = NOWHERE;
    for (let column = 0; column < columns; column += 1) {
      const cost = table.cost[row * columns + column];
      // Strict "<" keeps the earliest date when two days cost the same.
      if (cost < best) [second, best, bestColumn] = [best, cost, column];
      else if (cost < second) second = cost;
    }
    if (bestColumn === NOWHERE) continue;
    const priority = priorityOf(ctx.points[table.nodes[row]], best, second, style);
    if (priority > pick.priority) [pick.row, pick.column, pick.priority] = [row, bestColumn, priority];
  }
  return pick;
}

function priorityOf(points: number, best: number, second: number, style: RegretStyle): number {
  const regret = second === Infinity ? ONLY_OPTION_REGRET_KM : second - best;
  if (!style.slotsAreScarce) return regret;
  // With too few slots the choice is which leads get in at all: most points
  // first, and among equals the ones that cost the least driving.
  return points * POINTS_TIER_WEIGHT + regret - best;
}
