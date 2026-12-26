"use client";

import NumberFlow, { type Format } from "@number-flow/react";
import type { PlanTotals, RouteDayView } from "@/server/types";
import { baselineComparison, ceilingShare } from "./format";

const KM_FORMAT: Format = { maximumFractionDigits: 0 };

/** What the plan achieves, in one line: how close to perfect it is, then the size of the work. */
export function PlanSummaryStrip({ totals, routeDays }: { totals: PlanTotals; routeDays: readonly RouteDayView[] }) {
  const share = ceilingShare(totals);
  const doneCount = routeDays.reduce((sum, day) => sum + day.stops.filter((stop) => stop.status === "VISITED").length, 0);
  return (
    <section aria-label="Plan totals" className="flex flex-wrap items-center gap-x-9 gap-y-3">
      {share === null ? null : (
        <div className="flex items-center gap-3 max-sm:w-full">
          <NumberFlow value={share} suffix="%" className="font-mono text-display font-medium text-fg tabular" />
          <div className="flex flex-col">
            <span className="text-body font-medium text-fg">of the best possible score</span>
            <span className="text-small text-fg-2">{baselineComparison(totals)}</span>
          </div>
        </div>
      )}
      <dl className="flex gap-x-7 max-sm:w-full max-sm:justify-between">
        <Total label="Visits" value={totals.visits} />
        <Total label="Done" value={doneCount} />
        <Total label="Points" value={totals.points} />
        <Total label="Km" value={totals.km} format={KM_FORMAT} />
      </dl>
    </section>
  );
}

function Total({ label, value, format }: { label: string; value: number; format?: Format }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-small text-fg-3">{label}</dt>
      <dd className="font-mono text-title font-medium text-fg tabular">
        <NumberFlow value={value} format={format} />
      </dd>
    </div>
  );
}
