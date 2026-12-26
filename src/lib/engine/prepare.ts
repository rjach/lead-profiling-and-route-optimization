import { weekdayIndex } from "./calendar";
import { createRouteContext, OFFICE_NODE, type RouteContext } from "./context";
import { INFEASIBLE, returnMinute } from "./schedule";
import { isWorthVisiting, withScore } from "./scoring";
import type { BacklogEntry, BacklogReason, PlanInput } from "./types";

export type Prepared = {
  ctx: RouteContext;
  /** Weekday (0 = Monday) of each plan date. */
  weekdays: number[];
  /** Nodes that can be visited alone on at least one date. */
  reachable: number[];
  /** Leads worth visiting that no date can take, with the reason. */
  backlog: BacklogEntry[];
  /** HIGH and MEDIUM leads, reachable or not. */
  eligibleCount: number;
};

/**
 * Score the leads, keep HIGH and MEDIUM, and set aside the ones that could
 * not be visited even as the only stop of a day.
 *
 * @returns The route context for the kept leads, the reachable nodes, and the backlog so far
 */
export function preparePlan(input: Pick<PlanInput, "leads" | "dates" | "office" | "rules">): Prepared {
  const eligible = input.leads.map(withScore).filter(isWorthVisiting);
  const ctx = createRouteContext({ leads: eligible, office: input.office, rules: input.rules });
  const weekdays = input.dates.map(weekdayIndex);
  const distinctWeekdays = [...new Set(weekdays)];
  const reachable: number[] = [];
  const backlog: BacklogEntry[] = [];
  eligible.forEach((lead, index) => {
    const node = index + 1;
    const fitsSomeDay = distinctWeekdays.some(
      (weekday) => returnMinute(ctx, weekday, [node]) !== INFEASIBLE,
    );
    if (fitsSomeDay) reachable.push(node);
    else backlog.push({ leadId: lead.id, reason: unreachableReason(ctx, node) });
  });
  return { ctx, weekdays, reachable, backlog, eligibleCount: eligible.length };
}

function unreachableReason(ctx: RouteContext, node: number): BacklogReason {
  const out = ctx.minutes[OFFICE_NODE * ctx.size + node];
  const back = ctx.minutes[node * ctx.size + OFFICE_NODE];
  const fitsWithoutHours = ctx.shiftStart + out + ctx.visitMinutes + back <= ctx.shiftEnd;
  return fitsWithoutHours ? "HOURS_DO_NOT_FIT" : "TOO_FAR";
}
