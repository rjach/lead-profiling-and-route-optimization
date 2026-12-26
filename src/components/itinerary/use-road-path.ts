"use client";

import * as React from "react";
import type { RoadPath } from "@/server/types";
import type { ItineraryDay } from "./itinerary-data";

/** Changes when the stops do, so a replanned day asks for its path again. */
function pathKey(day: ItineraryDay): string | null {
  if (!day.routeDayId || day.stops.length === 0) return null;
  return [day.routeDayId, ...day.stops.map((stop) => stop.leadId)].join(":");
}

/**
 * Street directions for a day, kept while the page is open so going back to a day is instant.
 *
 * @returns The path, or null until it arrives. The map shows straight lines meanwhile.
 */
export function useRoadPath(day: ItineraryDay): RoadPath | null {
  const [paths, setPaths] = React.useState<Record<string, RoadPath>>({});
  const key = pathKey(day);
  const { routeDayId } = day;
  const isLoaded = key !== null && key in paths;

  React.useEffect(() => {
    if (!key || isLoaded) return;
    const controller = new AbortController();
    fetch(`/itinerary/road-path/${routeDayId}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Road path for ${routeDayId} answered ${response.status}`);
        return response.json() as Promise<RoadPath>;
      })
      .then((path) => setPaths((current) => ({ ...current, [key]: path })))
      .catch((error: unknown) => {
        // Straight lines stay on the map, so a rep loses nothing they need.
        if (!controller.signal.aborted) console.warn("Showing straight lines between stops:", error);
      });
    return () => controller.abort();
  }, [key, isLoaded, routeDayId]);

  return key ? (paths[key] ?? null) : null;
}
