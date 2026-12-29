"use client";

import * as React from "react";
import { LeadMap, type MapLead, type MapRoute } from "@/components/map/lead-map";
import { cn } from "@/components/ui/cn";
import type { PlanView, RoadPath, RouteDayView } from "@/server/types";
import { useJson } from "./use-json";

const FALLBACK_ROUTE_COLOR = "var(--fg-3)";

export interface PlanMapProps {
  plan: PlanView;
  routeDays: readonly RouteDayView[];
  /** Show only this rep's leads. Null shows everyone's. */
  repId: string | null;
  /** The day whose route is drawn. Null draws none. */
  routeDay: RouteDayView | undefined;
  selectedLeadId: string | null;
  onSelectLead: (leadId: string) => void;
  /** See `LeadMap`: for a map inside a scrolling page. */
  pageScroll?: boolean;
  className?: string;
}

/** The plan on the ground: every lead in its rep's colour, or one day's route with its stops numbered. */
export function PlanMap({ plan, routeDays, repId, routeDay, selectedLeadId, onSelectLead, pageScroll, className }: PlanMapProps) {
  const colorByRep = React.useMemo(() => new Map(plan.reps.map((rep) => [rep.id, rep.color])), [plan.reps]);
  const activeDay = routeDay && routeDay.stops.length > 0 ? routeDay : null;
  // The stop order is part of the address, so a re-planned day is asked for again.
  const stopOrder = activeDay?.stops.map((stop) => stop.leadId.slice(-4)).join("");
  const road = useJson<RoadPath>(activeDay ? `/plans/${plan.id}/road/${activeDay.id}?stops=${stopOrder}` : null);

  const leads = React.useMemo(() => {
    const shownDays = activeDay ? [activeDay] : routeDays.filter((day) => repId === null || day.repId === repId);
    return shownDays.flatMap((day) =>
      day.stops.flatMap((stop): MapLead[] => {
        const lead = plan.leads[stop.leadId];
        if (!lead) return [];
        const label = activeDay ? String(stop.order) : undefined;
        return [{ id: lead.id, name: lead.name, lat: lead.lat, lng: lead.lng, band: lead.score.band, color: colorByRep.get(day.repId), label }];
      }),
    );
  }, [activeDay, routeDays, repId, plan.leads, colorByRep]);

  const routes = React.useMemo((): MapRoute[] => {
    if (!activeDay) return [];
    const color = colorByRep.get(activeDay.repId) ?? FALLBACK_ROUTE_COLOR;
    const isRoad = road.data?.source === "road" && road.data.points.length > 1;
    if (isRoad && road.data) return [{ id: activeDay.id, color, points: road.data.points, arrows: true, officeTag: "Start" }];
    const stops = activeDay.stops.flatMap((stop) => plan.leads[stop.leadId] ?? []);
    const points = [plan.office, ...stops, plan.office].map(({ lat, lng }) => ({ lat, lng }));
    return [{ id: activeDay.id, color, points, dashed: true, arrows: true, officeTag: "Start" }];
  }, [activeDay, colorByRep, plan.office, plan.leads, road.data]);

  const isStraight = activeDay !== null && !road.loading && road.data?.source !== "road";
  return (
    <div className={cn("relative isolate overflow-hidden", className)}>
      <LeadMap
        office={plan.office}
        leads={leads}
        routes={routes}
        selectedLeadId={selectedLeadId}
        onSelectLead={onSelectLead}
        showNames={activeDay !== null}
        fitTo={activeDay ? "routes" : "all"}
        pageScroll={pageScroll}
        className="size-full"
      />
      {isStraight || road.loading ? (
        <p
          role="status"
          className="absolute bottom-3 left-3 z-500 rounded-inner bg-pop px-2 py-1 text-caption text-fg-2 shadow-pop transition-opacity delay-300 duration-fast starting:opacity-0"
        >
          {road.loading
            ? plan.travelMode === "walk"
              ? "Finding the way on foot"
              : "Finding the way by road"
            : "Straight lines: directions are not available right now"}
        </p>
      ) : null}
    </div>
  );
}
