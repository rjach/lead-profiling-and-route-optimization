"use client";

import * as React from "react";
import { distanceKm, type LatLng } from "@/lib/geo";
import type { JourneyPath, TravelMode } from "@/server/types";

/**
 * Ask for a new way once the rep is this far from where the last one started. Between requests the
 * line is trimmed to the rep's position, so it still moves with every step.
 */
const REFRESH_AFTER_KM: Record<TravelMode, number> = { walk: 0.06, drive: 0.25 };

/**
 * The way from where the rep is through the stops still open, asked for again when they have moved
 * a block or a stop is recorded. Null until the first answer, and whenever there is no position.
 *
 * @param openKey - Changes when the open stops do
 */
export function useJourneyPath(
  routeDayId: string | null,
  position: LatLng | null,
  openKey: string,
  mode: TravelMode,
): JourneyPath | null {
  const [anchor, setAnchor] = React.useState<LatLng | null>(null);
  const [answer, setAnswer] = React.useState<{ key: string; path: JourneyPath } | null>(null);

  // Adjusted while rendering rather than in an effect, so the request goes out in the same pass.
  const hasMoved = position !== null && (anchor === null || distanceKm(anchor, position) >= REFRESH_AFTER_KM[mode]);
  if (hasMoved) setAnchor({ lat: position.lat, lng: position.lng });
  if (position === null && anchor !== null) setAnchor(null);

  const key = routeDayId && anchor ? `${routeDayId}|${mode}|${openKey}|${anchor.lat},${anchor.lng}` : null;

  React.useEffect(() => {
    if (!key || !routeDayId || !anchor) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ lat: String(anchor.lat), lng: String(anchor.lng), mode });
    fetch(`/itinerary/journey-path/${routeDayId}?${query}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Journey path for ${routeDayId} answered ${response.status}`);
        return response.json() as Promise<JourneyPath>;
      })
      .then((path) => setAnswer({ key, path }))
      .catch((error: unknown) => {
        // The planned route stays on the map, so the rep still sees where to go.
        if (!controller.signal.aborted) console.warn("Journey path unavailable:", error);
      });
    return () => controller.abort();
  }, [key, routeDayId, anchor, mode]);

  if (!position) return null;
  // While a fresher way loads, the last one stays: it is at most a block out of date.
  return answer?.path ?? null;
}
