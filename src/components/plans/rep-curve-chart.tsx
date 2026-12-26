"use client";

import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { RepCurvePoint } from "@/server/types";
import { formatCount, plural } from "./format";

export type CurveMeasure = "coverage" | "points";

const AXIS_TICK = { fill: "var(--fg-3)", fontSize: 12 };
const FULL_COVERAGE = 100;
const MAX_BAR_WIDTH = 44;
const BAR_RADIUS: [number, number, number, number] = [4, 4, 0, 0];

// Opaque, so the gridlines do not show through the bars.
const OTHER_TEAM_FILL = "color-mix(in oklab, var(--fg) 14%, var(--bg))";

const MEASURES = {
  coverage: { key: "coveragePercent", domain: [0, FULL_COVERAGE], format: (value: number) => `${Math.round(value)}%` },
  points: { key: "points", domain: [0, "auto"], format: formatCount },
} as const;

/** One bar per team size, with this plan's team picked out. */
export default function RepCurveChart({ curve, measure, currentReps }: { curve: RepCurvePoint[]; measure: CurveMeasure; currentReps: number }) {
  const { key, domain, format } = MEASURES[measure];
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={curve} margin={{ top: 20, right: 0, bottom: 0, left: 0 }} accessibilityLayer>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="reps" tickLine={false} axisLine={false} tick={AXIS_TICK} tickFormatter={(reps: number) => plural(reps, "rep")} />
        <YAxis domain={[...domain]} width={44} tickLine={false} axisLine={false} tick={AXIS_TICK} tickFormatter={format} tickCount={3} />
        <Tooltip cursor={{ fill: "var(--hover)" }} isAnimationActive={false} content={<CurveTooltip />} />
        <Bar dataKey={key} maxBarSize={MAX_BAR_WIDTH} radius={BAR_RADIUS} isAnimationActive={false}>
          {curve.map((point) => (
            <Cell key={point.reps} fill={point.reps === currentReps ? "var(--accent)" : OTHER_TEAM_FILL} />
          ))}
          <LabelList dataKey={key} position="top" formatter={(value) => format(Number(value))} fill="var(--fg-2)" fontSize={12} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function CurveTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload: RepCurvePoint }[] }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-control bg-pop px-3 py-2 text-small text-fg-2 shadow-pop">
      <p className="font-medium text-fg">{plural(point.reps, "rep")}</p>
      <p>{plural(point.visits, "visit")}</p>
      <p>{plural(point.points, "point")}</p>
      <p>{Math.round(point.coveragePercent)}% of worthwhile leads</p>
    </div>
  );
}
