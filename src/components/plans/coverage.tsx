"use client";

import type { PlanView } from "@/server/types";
import { Backlog } from "./backlog";
import { RepCurve } from "./rep-curve";
import { RepTotalsTable } from "./rep-totals-table";

/** Is everyone covered: who does how much, what is left out and why, and whether another rep would help. */
export function Coverage({ plan }: { plan: PlanView }) {
  return (
    <div className="grid gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-10">
        <RepTotalsTable plan={plan} />
        <RepCurve planId={plan.id} currentReps={plan.reps.length} />
      </div>
      <Backlog plan={plan} />
    </div>
  );
}
