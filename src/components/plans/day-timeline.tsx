import { cn } from "@/components/ui/cn";
import type { PlanLead, PlanRules, RouteDayView, VisitStatus } from "@/server/types";
import { clockToMinutes } from "./format";
import { repCssColor } from "./rep-identity";

const PERCENT = 100;
/** Same ranking as the signal bars in the band badge. */
const BAND_HEIGHT = { HIGH: "100%", MEDIUM: "66%", LOW: "36%" } as const;
const PLANNED_TINT = "42%";

function barColor(status: VisitStatus, color: string): string {
  if (status === "VISITED") return color;
  if (status === "PLANNED") return `color-mix(in oklab, ${color} ${PLANNED_TINT}, transparent)`;
  return "var(--line-strong)";
}

export interface DayTimelineProps {
  routeDay: RouteDayView;
  rules: PlanRules;
  leads: Record<string, PlanLead>;
  /** The rep's stored hex. */
  color: string;
  className?: string;
}

/**
 * One day drawn over the shift: a bar per visit, as wide as it lasts and as tall
 * as its priority, solid once it is done. Gaps are driving and waiting.
 */
export function DayTimeline({ routeDay, rules, leads, color, className }: DayTimelineProps) {
  const shiftStart = clockToMinutes(rules.shiftStart);
  const shiftMinutes = Math.max(1, clockToMinutes(rules.shiftEnd) - shiftStart);
  const cssColor = repCssColor(color);
  return (
    <span aria-hidden className={cn("relative block h-4 w-full", className)}>
      {routeDay.stops.map((stop) => {
        const start = clockToMinutes(stop.start);
        const length = clockToMinutes(stop.finish) - start;
        return (
          <span
            key={stop.leadId}
            className="absolute bottom-0 min-w-1 rounded-[2px] transition-colors duration-fast"
            style={{
              left: `${((start - shiftStart) / shiftMinutes) * PERCENT}%`,
              width: `calc(${(length / shiftMinutes) * PERCENT}% - 1px)`,
              height: BAND_HEIGHT[leads[stop.leadId]?.score.band ?? "LOW"],
              backgroundColor: barColor(stop.status, cssColor),
            }}
          />
        );
      })}
    </span>
  );
}

/** Explains the bars once, beside the calendar. */
export function TimelineLegend({ className }: { className?: string }) {
  return (
    <span className={cn("items-center gap-4 text-caption text-fg-3", className)}>
      <span className="flex items-center gap-1.5">
        <span aria-hidden className="flex h-3 items-end gap-px">
          <span className="h-[36%] w-1 rounded-[1px] bg-fg-3/45" />
          <span className="h-[66%] w-1 rounded-[1px] bg-fg-3/45" />
          <span className="h-full w-1 rounded-[1px] bg-fg-3/45" />
        </span>
        Taller is higher priority
      </span>
      <span className="flex items-center gap-1.5">
        <span aria-hidden className="h-3 w-1.5 rounded-[1px] bg-fg-3" />
        Solid is visited
      </span>
    </span>
  );
}
