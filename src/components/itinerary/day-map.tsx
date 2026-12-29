"use client";

import * as React from "react";
import { LeadMap, type MapLead, type MapRoute } from "@/components/map/lead-map";
import type { LatLng } from "@/lib/geo";
import type { JourneyPath } from "@/server/types";
import { splitAtStops } from "@/components/map/route-legs";
import type { Itinerary, ItineraryDay } from "./itinerary-data";
import { trimPathFrom } from "./journey/trim-path";
import { LegStepper, WHOLE_DAY } from "./leg-stepper";
import { useRoadPath } from "./use-road-path";

/** Recorded stops fade back, so the open ones stand out. */
const DONE_COLOR = "var(--fg-3)";
/** The way already travelled: present, but quieter than the way ahead. */
const TRAIL_COLOR = "var(--fg-3)";
/** The rest of the day around the leg in focus. */
const CONTEXT_COLOR = "var(--fg-3)";

/** What the map shows of a journey on this day. */
export interface DayMapJourney {
  /** Where the rep is, or was last seen. Null hides the dot. */
  you: (LatLng & { label: string }) | null;
  trail: LatLng[][];
  /** The way from `you` through the open stops. Set only while the phone is followed live. */
  path: JourneyPath | null;
  /** True while the phone is followed: the route then starts at `you`, and still ends at the office. */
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
    return { id: "journey", color, points, dashed: path.source !== "road", arrows: true };
  }
  if (!you || path) return null;
  const open = day.stops.filter((stop) => stop.status === "PLANNED").map(({ lead }) => lead);
  return { id: "journey", color, points: [you, ...open, office], dashed: true, arrows: true };
}

/** The leg to the next stop not yet visited, or the way home once every stop is done. */
function nextLeg(day: ItineraryDay): number {
  const next = day.stops.findIndex((stop) => stop.status === "PLANNED");
  return next === -1 ? day.stops.length : next;
}

/** The tag on the office pin: where the leg in focus starts or ends there. */
function officeTagFor(leg: number, legCount: number): string | undefined {
  if (leg === WHOLE_DAY || leg === 0) return "Start";
  return leg === legCount - 1 ? "Finish" : undefined;
}

/**
 * Which leg is in focus. Starts on the next stop's leg, follows a stop picked on the map or the
 * timeline, and otherwise stays where the stepper put it.
 */
function useFocusedLeg(day: ItineraryDay, selectedLeadId: string | null) {
  const [leg, setLeg] = React.useState(() => nextLeg(day));
  const [seen, setSeen] = React.useState({ date: day.date, selectedLeadId });
  if (seen.date !== day.date || seen.selectedLeadId !== selectedLeadId) {
    setSeen({ date: day.date, selectedLeadId });
    const picked = day.stops.findIndex((stop) => stop.leadId === selectedLeadId);
    if (picked !== -1) setLeg(picked);
    else if (seen.date !== day.date) setLeg(nextLeg(day));
  }
  return [Math.min(leg, day.stops.length), setLeg] as const;
}

/** The day's route on the map, numbered like the timeline, one leg at a time. */
export function DayMap({ day, itinerary, selectedLeadId, onSelect, journey = null }: DayMapProps) {
  const { office, rep } = itinerary;
  const roadPath = useRoadPath(day);
  const { stops } = day;
  const isLive = Boolean(journey?.live && journey.you);
  const [leg, setLeg] = useFocusedLeg(day, selectedLeadId);
  const legStop = leg === WHOLE_DAY ? undefined : stops[leg];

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
    const legs = splitAtStops(points, stops.map(({ lead }) => lead));
    const officeTag = officeTagFor(leg, legs.length);
    if (leg === WHOLE_DAY || !legs[leg]) {
      return [...trail, { id: day.date, color: rep.color, points, dashed: !isRoad, arrows: true, officeTag }];
    }
    return [
      ...trail,
      { id: `${day.date}-day`, color: CONTEXT_COLOR, points, dashed: !isRoad, muted: true },
      { id: `${day.date}-leg-${leg}`, color: rep.color, points: legs[leg], dashed: !isRoad, arrows: true, officeTag },
    ];
  }, [office, stops, roadPath, rep.color, day, journey, isLive, leg]);

  return (
    <div className="relative size-full">
      <LeadMap
        office={office}
        leads={leads}
        routes={routes}
        you={journey?.you ?? null}
        follow={isLive}
        // The stop the leg in focus drives to stands out, so the line and its end read together.
        selectedLeadId={isLive ? selectedLeadId : (legStop?.leadId ?? selectedLeadId)}
        onSelectLead={onSelect}
        pageScroll
        className="rounded-card"
      />
      {isLive ? null : <LegStepper stops={stops} leg={leg} onLegChange={setLeg} />}
    </div>
  );
}
