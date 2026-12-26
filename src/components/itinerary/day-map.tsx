"use client";

import * as React from "react";
import { LeadMap, type MapLead, type MapRoute } from "@/components/map/lead-map";
import type { Itinerary, ItineraryDay } from "./itinerary-data";
import { useRoadPath } from "./use-road-path";

/** Recorded stops fade back, so the open ones stand out. */
const DONE_COLOR = "var(--fg-3)";

interface DayMapProps {
  day: ItineraryDay;
  itinerary: Itinerary;
  selectedLeadId: string | null;
  onSelect: (leadId: string) => void;
}

/** The day's route on the map, numbered like the timeline. */
export function DayMap({ day, itinerary, selectedLeadId, onSelect }: DayMapProps) {
  const { office, rep } = itinerary;
  const roadPath = useRoadPath(day);
  const { stops } = day;

  const leads = React.useMemo<MapLead[]>(
    () =>
      stops.map(({ lead, order, status }) => ({
        id: lead.id,
        name: lead.name,
        lat: lead.lat,
        lng: lead.lng,
        band: lead.score.band,
        color: status === "PLANNED" ? rep.color : DONE_COLOR,
        label: String(order),
      })),
    [stops, rep.color],
  );

  const routes = React.useMemo<MapRoute[]>(() => {
    const straight = [office, ...stops.map(({ lead }) => lead), office];
    const isRoad = roadPath?.source === "road";
    const points = isRoad ? roadPath.points : straight;
    return [{ id: day.date, color: rep.color, points, dashed: !isRoad }];
  }, [office, stops, roadPath, rep.color, day.date]);

  return (
    <LeadMap
      office={office}
      leads={leads}
      routes={routes}
      selectedLeadId={selectedLeadId}
      onSelectLead={onSelect}
      pageScroll
      className="rounded-card"
    />
  );
}
