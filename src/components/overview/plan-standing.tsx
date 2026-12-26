import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { PlanSummary } from "@/server/types";
import { countOf, formatDayRange, totalStops } from "./format";

const percentOf = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);

function ProgressBar({ plan, total }: { plan: PlanSummary; total: number }) {
  const { visited, skipped, notInterested } = plan.progress;
  return (
    <div
      role="progressbar"
      aria-label="Visits done"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={visited}
      aria-valuetext={`${visited} of ${total} visits done`}
      className="flex h-1.5 w-full gap-px overflow-hidden rounded-full bg-fill-2"
    >
      <span className="h-full bg-accent" style={{ width: `${percentOf(visited, total)}%` }} />
      <span className="h-full bg-fg-disabled" style={{ width: `${percentOf(skipped + notInterested, total)}%` }} />
    </div>
  );
}

function describeOutcomes(plan: PlanSummary): string {
  const { planned, skipped, notInterested } = plan.progress;
  const parts = [`${planned} to go`];
  if (skipped > 0) parts.push(`${skipped} skipped`);
  if (notInterested > 0) parts.push(`${notInterested} not interested`);
  return parts.join(", ");
}

function Fact({ value, children }: { value: string; children: React.ReactNode }) {
  return (
    <p className="text-body text-fg-2">
      <span className="font-mono font-medium text-fg tabular">{value}</span> {children}
    </p>
  );
}

/** How the current plan is going: visits done, points against the best possible, and what did not fit. */
export function PlanStanding({ plan }: { plan: PlanSummary }) {
  const total = totalStops(plan.progress);
  // Rounded down, so 100% is only shown when nothing was left on the table.
  const share = Math.floor(percentOf(plan.totals.points, plan.totals.ceilingPoints));
  return (
    <section aria-labelledby="plan-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col">
          <h2 id="plan-heading" className="text-title font-semibold text-fg">
            {plan.name}
          </h2>
          <p className="text-small text-fg-3">
            {formatDayRange(plan.startDate, plan.endDate)}, {countOf(plan.repCount, "rep")}
          </p>
        </div>
        <Button size="sm" nativeButton={false} render={<Link href={`/plans/${plan.id}`} />}>
          Open plan
        </Button>
      </div>
      <div className="flex flex-col gap-2">
        <ProgressBar plan={plan} total={total} />
        <div className="flex flex-wrap justify-between gap-x-4 text-small text-fg-2 tabular">
          <span>
            {plan.progress.visited} of {countOf(total, "visit")} done
          </span>
          {plan.progress.planned < total ? <span className="text-fg-3">{describeOutcomes(plan)}</span> : null}
        </div>
      </div>
      <div className="flex flex-wrap gap-x-8 gap-y-1">
        <Fact value={plan.totals.points.toLocaleString("en-US")}>points planned</Fact>
        <Fact value={`${share}%`}>of the best possible score</Fact>
        <Fact value={plan.backlogCount.toLocaleString("en-US")}>
          {plan.backlogCount === 1 ? "lead" : "leads"} in the backlog
        </Fact>
      </div>
    </section>
  );
}
