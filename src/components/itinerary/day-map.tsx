"use client";

import * as React from "react";
import { LeadMap, type MapLead, type MapRoute } from "@/components/map/lead-map";
import type { LatLng } from "@/lib/geo";
import type { JourneyPath } from "@/server/types";
import type { Itinerary, ItineraryDay } from "./itinerary-data";
import { trimPathFrom } from "./journey/trim-path";
import { useRoadPath } from "./use-road-path";

/** Recorded stops fade back, so the open ones stand out. */
const DONE_COLOR = "var(--fg-3)";
/** The way already travelled: present, but quieter than the way ahead. */
const TRAIL_COLOR = "var(--fg-3)";

/** What the map shows of a journey on this day. */
export interface DayMapJourney {
  /** Where the rep is, or was last seen. Null hides the dot. */
  you: (LatLng & { label: string }) | null;
  trail: LatLng[][];
  /** The way from `you` through the open stops. Set only while the phone is followed live. */
  path: JourneyPath | null;
  /** True while the phone is followed: the route then starts at `you`, not the office. */
  live: boolean;
}

interface DayMapProps {
  day: ItineraryDay;
  itinerary: Itinerary;
  selectedLeadId: string | null;
  onSelect: (leadId: string) => void;
  journey?: DayMapJourney | null;
}

/**
 * The way ahead while travelling, through the open stops and back to the office: the street path
 * when it has arrived, else straight lines from the rep.
 */
function liveRoute(day: ItineraryDay, journey: DayMapJourney, office: LatLng, color: string): MapRoute | null {
  const { path, you } = journey;
  if (path && path.points.length > 1) {
    // Trimmed to the rep's position on every fix, so the line shrinks as they walk.
    const points = you ? trimPathFrom(path.points, you) : path.points;
    return { id: "journey", color, points, dashed: path.source !== "road" };
  }
  if (!you || path) return null;
  const open = day.stops.filter((stop) => stop.status === "PLANNED").map(({ lead }) => lead);
  return { id: "journey", color, points: [you, ...open, office], dashed: true };
}

/** The day's route on the map, numbered like the timeline. */
export function DayMap({ day, itinerary, selectedLeadId, onSelect, journey = null }: DayMapProps) {
  const { office, rep } = itinerary;
  const roadPath = useRoadPath(day);
  const { stops } = day;
  const isLive = Boolean(journey?.live && journey.you);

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
    const trail = (journey?.trail ?? []).map((points, index) => ({ id: `trail-${index}`, color: TRAIL_COLOR, points }));
    if (isLive && journey) {
      const ahead = liveRoute(day, journey, office, rep.color);
      return ahead ? [...trail, ahead] : trail;
    }
    const straight = [office, ...stops.map(({ lead }) => lead), office];
    const isRoad = roadPath?.source === "road";
    const points = isRoad ? roadPath.points : straight;
    return [...trail, { id: day.date, color: rep.color, points, dashed: !isRoad }];
  }, [office, stops, roadPath, rep.color, day, journey, isLive]);

  return (
    <LeadMap
      office={office}
      leads={leads}
      routes={routes}
      you={journey?.you ?? null}
      showOffice={!isLive}
      follow={isLive}
      selectedLeadId={selectedLeadId}
      onSelectLead={onSelect}
      pageScroll
      className="rounded-card"
    />
  );
}
