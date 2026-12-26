"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import type { RepCurvePoint } from "@/server/types";
import { plural } from "./format";
import type { CurveMeasure } from "./rep-curve-chart";
import { readRepCurve } from "./rep-curve-reading";
import { useJson } from "./use-json";

const MEASURE_OPTIONS = [
  { value: "coverage", label: "Leads visited" },
  { value: "points", label: "Points" },
] as const;

const SKELETON_BARS = ["38%", "62%", "80%", "88%", "91%", "92%"];

const RepCurveChart = dynamic(() => import("./rep-curve-chart"), { ssr: false, loading: () => <ChartSkeleton /> });

/** Answers "how many reps do you need?" by planning the same days for teams of one to six. */
export function RepCurve({ planId, currentReps }: { planId: string; currentReps: number }) {
  const [measure, setMeasure] = React.useState<CurveMeasure>("coverage");
  const { data: curve, loading, failed, retry } = useJson<RepCurvePoint[]>(`/plans/${planId}/rep-curve`);
  return (
    <section aria-labelledby="rep-curve-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex max-w-md min-w-56 flex-1 flex-col gap-0.5">
          <h2 id="rep-curve-title" className="text-title font-semibold text-fg">
            How many reps do you need?
          </h2>
          <p aria-live="polite" className="text-body text-fg-2">
            {loading ? "Planning the same days for teams of 1 to 6. This takes a few seconds." : curve ? `${readRepCurve(curve)} This plan has ${plural(currentReps, "rep")}.` : null}
          </p>
        </div>
        <SegmentedControl aria-label="What the chart shows" size="sm" options={MEASURE_OPTIONS} value={measure} onValueChange={setMeasure} />
      </div>
      <div className="h-56" aria-busy={loading}>
        {failed ? <CurveError onRetry={retry} /> : curve ? <RepCurveChart curve={curve} measure={measure} currentReps={currentReps} /> : <ChartSkeleton />}
      </div>
      <p className="text-caption text-fg-3">
        {measure === "coverage" ? "Share of high and medium priority leads visited, by team size." : "Total points of the leads visited, by team size."}
      </p>
    </section>
  );
}

function ChartSkeleton() {
  return (
    <div aria-hidden className="flex h-full items-end justify-around pb-7 pl-11">
      {SKELETON_BARS.map((height, index) => (
        <Skeleton key={index} className="w-11 max-w-[12%] rounded-b-none" style={{ height }} />
      ))}
    </div>
  );
}

function CurveError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex h-full flex-col items-start justify-center gap-3">
      <p className="text-body text-fg-2">The comparison could not be worked out. Check your connection and try again.</p>
      <Button size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
