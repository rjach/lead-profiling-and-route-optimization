import { Building2, Check, Minus, X } from "lucide-react";
import { cn } from "@/components/ui/cn";
import type { OverviewStop, VisitStatus } from "@/server/types";

/** A full day has up to twelve stops; phones show the first few and the itinerary has the rest. */
const PHONE_STOP_LIMIT = 5;

const STATUS_LABEL: Record<VisitStatus, string> = {
  PLANNED: "planned",
  VISITED: "visited",
  SKIPPED: "skipped",
  NOT_INTERESTED: "not interested",
};

const markerClass = "relative z-1 flex size-4 shrink-0 items-center justify-center rounded-full [&_svg]:size-2.5 [&_svg]:stroke-3!";

/** Filled means the rep has been there, a ring means still to come, grey means it will not happen. */
function StopMarker({ status, color }: { status: VisitStatus; color: string }) {
  if (status === "VISITED") {
    return (
      <span aria-hidden className={cn(markerClass, "text-rep-fg")} style={{ backgroundColor: color }}>
        <Check />
      </span>
    );
  }
  if (status === "PLANNED") {
    return <span aria-hidden className={cn(markerClass, "border-2 bg-bg")} style={{ borderColor: color }} />;
  }
  return (
    <span aria-hidden className={cn(markerClass, "bg-fg-3 text-bg")}>
      {status === "SKIPPED" ? <Minus /> : <X />}
    </span>
  );
}

function Connector() {
  return (
    <span
      aria-hidden
      className="absolute top-5 bottom-0 left-[7.5px] w-px bg-line-strong sm:top-[7.5px] sm:right-1 sm:bottom-auto sm:left-5 sm:h-px sm:w-auto"
    />
  );
}

const itemClass = "relative flex min-w-0 gap-3 pb-3 sm:flex-col sm:gap-2 sm:pr-4 sm:pb-0";
const textClass = "flex min-w-0 flex-1 gap-3 text-small sm:flex-col sm:gap-0.5";
const timeClass = "w-10 shrink-0 font-mono text-caption leading-[1.125rem] tabular";

export interface RouteTimelineProps {
  stops: readonly OverviewStop[];
  /** When the rep is back at the office, "HH:MM". */
  returnTime: string;
  /** CSS colour of the rep. */
  color: string;
}

/** A day in order: start time and lead for each stop, then the time back at the office. Vertical on phones. */
export function RouteTimeline({ stops, returnTime, color }: RouteTimelineProps) {
  const hiddenOnPhone = stops.length - PHONE_STOP_LIMIT;
  return (
    <ol className="grid grid-cols-1 sm:grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] sm:gap-y-4">
      {stops.map((stop, index) => (
        <li key={stop.leadId} className={cn(itemClass, index >= PHONE_STOP_LIMIT && "max-sm:hidden")}>
          <Connector />
          <StopMarker status={stop.status} color={color} />
          <span className={textClass}>
            <span className={cn(timeClass, "text-fg-2")}>{stop.start}</span>
            <span className={cn("min-w-0 max-sm:truncate sm:line-clamp-2", stop.status === "PLANNED" ? "text-fg" : "text-fg-2")}>
              {stop.leadName}
              <span className="sr-only">, {STATUS_LABEL[stop.status]}</span>
            </span>
          </span>
        </li>
      ))}
      {hiddenOnPhone > 0 ? (
        <li className={cn(itemClass, "sm:hidden")}>
          <Connector />
          <span aria-hidden className="flex size-4 shrink-0 items-center justify-center">
            <span className="relative z-1 size-1.5 rounded-full bg-fg-3" />
          </span>
          <span className="text-small text-fg-3">
            {hiddenOnPhone} more {hiddenOnPhone === 1 ? "stop" : "stops"}
          </span>
        </li>
      ) : null}
      <li className={cn(itemClass, "max-sm:pb-0")}>
        <span aria-hidden className="relative z-1 flex size-4 shrink-0 items-center justify-center text-fg-3">
          <Building2 className="size-4" />
        </span>
        <span className={cn(textClass, "text-fg-3")}>
          <span className={timeClass}>{returnTime}</span>
          <span>Back at office</span>
        </span>
      </li>
    </ol>
  );
}
