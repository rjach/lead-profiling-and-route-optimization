import Link from "next/link";
import { Smartphone } from "lucide-react";
import { RepAvatar } from "@/components/reps/rep-avatar";
import { repColorIdFromHex } from "@/components/reps/rep-color-id";
import { Button } from "@/components/ui/button";
import { repColorVar } from "@/components/ui/rep-colors";
import type { OverviewRoute } from "@/server/types";
import { countOf } from "./format";
import { RouteTimeline } from "./route-timeline";

const NEUTRAL_COLOR = "var(--fg-3)";

function describeLoad(route: OverviewRoute): string {
  if (route.stops.length === 0) return "No visits";
  return `${countOf(route.stops.length, "stop")}, ${route.totals.km.toFixed(1)} km`;
}

function RouteRow({ route, planId }: { route: OverviewRoute; planId: string }) {
  const { rep, stops, totals, date } = route;
  const colorId = repColorIdFromHex(rep.color);
  const hasStops = stops.length > 0;
  return (
    <li className="group/route relative -mx-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-4 rounded-card px-3 py-4 transition-colors duration-quick hover:bg-hover xl:grid-cols-[12rem_minmax(0,1fr)_auto]">
      <div className="flex items-center gap-3 self-start">
        <RepAvatar name={rep.name} color={rep.color} aria-hidden />
        <div className="flex min-w-0 flex-1 flex-col">
          {/* The link covers the row; the itinerary button sits above it. */}
          <Link
            href={`/plans/${planId}?rep=${rep.id}&date=${date}`}
            className="truncate text-body font-medium text-fg outline-none after:absolute after:inset-0 after:rounded-card after:outline-2 after:outline-transparent focus-visible:after:outline-ring"
          >
            {rep.name}
          </Link>
          <span className="text-small text-fg-3 tabular">{describeLoad(route)}</span>
        </div>
      </div>
      {hasStops ? (
        <>
          {/* 8px down puts the first stop level with the middle of the avatar. */}
          <div className="order-last col-span-full min-w-0 max-sm:pl-2 xl:order-none xl:col-span-1 xl:pt-2">
            <RouteTimeline
              stops={stops}
              returnTime={totals.returnTime}
              color={colorId ? repColorVar(colorId) : NEUTRAL_COLOR}
            />
          </div>
          <Button
            size="sm"
            variant="ghost"
            className="z-2 mt-0.5 self-start"
            nativeButton={false}
            leadingIcon={<Smartphone aria-hidden />}
            render={<Link href={`/itinerary/${planId}/${rep.id}?date=${date}`} aria-label={`Itinerary for ${rep.name}`} />}
          >
            Itinerary
          </Button>
        </>
      ) : null}
    </li>
  );
}

/** One row per rep for a day. A row opens the plan on that rep and day; the button opens the phone itinerary. */
export function DayRoutes({ routes, planId, heading }: { routes: readonly OverviewRoute[]; planId: string; heading: string }) {
  return (
    <section aria-labelledby="day-routes-heading" className="flex flex-col gap-1">
      <h2 id="day-routes-heading" className="text-title font-semibold text-fg">
        {heading}
      </h2>
      <ul className="flex flex-col">
        {routes.map((route) => (
          <RouteRow key={route.routeDayId} route={route} planId={planId} />
        ))}
      </ul>
    </section>
  );
}
