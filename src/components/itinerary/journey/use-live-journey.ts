"use client";

import * as React from "react";
import type { Day, JourneyView } from "@/server/types";

/** About as often as a rep's phone sends its position. */
const POLL_EVERY_MS = 10_000;

/**
 * Today's journey of a rep, kept fresh while the page is visible, so an admin's map follows the rep
 * as they move. Other days are as the page loaded them.
 *
 * @param enabled - Off for the rep themself: their own phone already has the live position
 */
export function useLiveJourney(
  repId: string,
  today: Day,
  initial: Record<Day, JourneyView>,
  enabled: boolean,
): Record<Day, JourneyView> {
  const [latest, setLatest] = React.useState<JourneyView | null | undefined>(undefined);

  React.useEffect(() => {
    if (!enabled) return;
    let controller: AbortController | null = null;
    const poll = async () => {
      if (document.visibilityState !== "visible") return;
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch(`/itinerary/journey-live/${repId}?date=${today}`, { signal: controller.signal, cache: "no-store" });
        if (response.ok) setLatest((await response.json()) as JourneyView | null);
      } catch {
        // The last known position stays on the map until the next poll answers.
      }
    };
    const timer = window.setInterval(() => void poll(), POLL_EVERY_MS);
    const onShow = () => void poll();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
      controller?.abort();
    };
  }, [enabled, repId, today]);

  return React.useMemo(() => {
    if (latest === undefined) return initial;
    const others = Object.fromEntries(Object.entries(initial).filter(([day]) => day !== today));
    return latest ? { ...others, [today]: latest } : others;
  }, [initial, latest, today]);
}
