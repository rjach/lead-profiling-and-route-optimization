"use client";

import * as React from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Route } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import type { ItineraryStop } from "./itinerary-data";

/** The whole day instead of one leg. */
export const WHOLE_DAY = -1;

interface LegStepperProps {
  stops: readonly ItineraryStop[];
  /** 0 is office to stop 1; `stops.length` is the last stop back to the office; WHOLE_DAY shows every leg. */
  leg: number;
  onLegChange: (leg: number) => void;
}

function EndName({ stop }: { stop: ItineraryStop | undefined }) {
  if (!stop) return <span className="shrink-0">Office</span>;
  return (
    <span className="flex min-w-0 items-center gap-1">
      <span className="tabular shrink-0 font-mono text-fg-3">{stop.order}</span>
      <span className="truncate">{stop.lead.name}</span>
    </span>
  );
}

/**
 * Steps the map through the day one drive at a time, so a rep follows a single leg instead of tracing
 * a whole loop that crosses itself. Sits over the bottom left of the map.
 */
export function LegStepper({ stops, leg, onLegChange }: LegStepperProps) {
  const legCount = stops.length + 1;
  if (leg === WHOLE_DAY) {
    return (
      <div data-map-overlay className="absolute bottom-3 left-3 z-1000 rounded-control bg-pop p-0.5 shadow-pop">
        <Button size="sm" variant="ghost" leadingIcon={<Route aria-hidden />} onClick={() => onLegChange(0)}>
          Follow one leg at a time
        </Button>
      </div>
    );
  }
  const from = leg === 0 ? undefined : stops[leg - 1];
  const to = stops[leg];
  return (
    <div
      data-map-overlay
      role="group"
      aria-label="Leg on the map"
      className="absolute right-14 bottom-3 left-3 z-1000 flex max-w-md items-center gap-1 rounded-control bg-pop p-0.5 shadow-pop"
    >
      <IconButton size="sm" label="Previous leg" disabled={leg === 0} onClick={() => onLegChange(leg - 1)}>
        <ChevronLeft aria-hidden />
      </IconButton>
      <div className="min-w-0 flex-1 px-1" aria-live="polite">
        <p className="text-caption text-fg-3">
          Leg <span className="tabular font-mono">{leg + 1}</span> of <span className="tabular font-mono">{legCount}</span>
        </p>
        <p className="flex min-w-0 items-center gap-1.5 text-small font-medium text-fg">
          <EndName stop={from} />
          <ArrowRight className="size-3.5 shrink-0 text-fg-3" aria-label="to" />
          <EndName stop={to} />
        </p>
      </div>
      <IconButton size="sm" label="Next leg" disabled={leg === legCount - 1} onClick={() => onLegChange(leg + 1)}>
        <ChevronRight aria-hidden />
      </IconButton>
      <IconButton size="sm" label="Show the whole day" onClick={() => onLegChange(WHOLE_DAY)}>
        <Route aria-hidden />
      </IconButton>
    </div>
  );
}
