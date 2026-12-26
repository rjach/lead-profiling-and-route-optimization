import { Badge } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";
import type { ItineraryDay } from "./itinerary-data";
import { formatLongDay } from "./itinerary-format";

function Total({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="flex flex-col-reverse gap-0.5">
      <dt className="text-caption text-fg-3">{label}</dt>
      <dd className="tabular font-mono text-title font-medium text-fg">
        {value}
        {unit ? <span className="ml-1 text-small text-fg-3">{unit}</span> : null}
      </dd>
    </div>
  );
}

/** The day in one glance: how many are done, how far it is and when the rep is back. */
export function DaySummary({ day, isToday, className }: { day: ItineraryDay; isToday: boolean; className?: string }) {
  const { stops, totals } = day;
  const done = stops.filter((stop) => stop.status !== "PLANNED").length;
  return (
    <section className={cn("flex flex-col gap-3", className)}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h2 className="text-heading font-semibold text-fg">{formatLongDay(day.date)}</h2>
        {isToday ? <Badge variant="info">Today</Badge> : null}
      </div>
      {stops.length > 0 && totals ? (
        <dl className="grid max-w-sm grid-cols-3 gap-4">
          <Total label="Stops done" value={`${done}/${stops.length}`} />
          <Total label="Distance" value={totals.km.toFixed(1)} unit="km" />
          <Total label="Back at" value={totals.returnTime} />
        </dl>
      ) : null}
    </section>
  );
}
