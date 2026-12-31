"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { plural } from "@/components/plans/format";
import type { ReportDayPoint } from "@/server/types";
import { DONE_FILL, PLANNED_FILL } from "./report-colors";
import { formatShortDay, formatTooltipDay } from "./report-format";

const AXIS_TICK = { fill: "var(--fg-3)", fontSize: 12 };
const MAX_BAR_WIDTH = 28;
const BAR_RADIUS: [number, number, number, number] = [4, 4, 0, 0];

/**
 * Visits planned and done per working day. Done is part of planned, so it is drawn over the planned
 * bar rather than beside it: the grey left above a bar is the work that did not happen.
 */
export default function ReportChart({ daily }: { daily: ReportDayPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={daily} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barGap={-MAX_BAR_WIDTH} accessibilityLayer>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="date" tickLine={false} axisLine={false} tick={AXIS_TICK} tickFormatter={formatShortDay} minTickGap={16} />
        <YAxis width={32} tickLine={false} axisLine={false} tick={AXIS_TICK} allowDecimals={false} tickCount={4} />
        <Tooltip cursor={{ fill: "var(--hover)" }} isAnimationActive={false} content={<DayTooltip />} />
        <Bar dataKey="planned" name="Planned" fill={PLANNED_FILL} maxBarSize={MAX_BAR_WIDTH} radius={BAR_RADIUS} isAnimationActive={false} />
        <Bar dataKey="done" name="Done" fill={DONE_FILL} maxBarSize={MAX_BAR_WIDTH} radius={BAR_RADIUS} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function DayTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload: ReportDayPoint }[] }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-control bg-pop px-3 py-2 text-small text-fg-2 shadow-pop">
      <p className="font-medium text-fg">{formatTooltipDay(point.date)}</p>
      <p>
        {point.done} of {plural(point.planned, "visit")} done
      </p>
      <p>{plural(point.orders, "order")}</p>
    </div>
  );
}

