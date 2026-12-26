"use client";

import * as React from "react";
import { toast, toastUndo } from "@/components/ui/toaster";
import { setStopStatus } from "@/server/plan-actions";
import type { VisitStatus } from "@/server/types";
import type { ItineraryDay, ItineraryStop } from "./itinerary-data";
import { getOutcome } from "./outcomes";

/** Leaving `note` out keeps the note already there, so an undo never loses what the rep wrote. */
type StopChange = { routeDayId: string; leadId: string; status: VisitStatus; note?: string | null };

const OFFLINE_ERROR = "You seem to be offline. Try again when you have a signal.";

function applyChange(days: ItineraryDay[], change: StopChange): ItineraryDay[] {
  return days.map((day) => {
    if (day.routeDayId !== change.routeDayId) return day;
    const stops = day.stops.map((stop) =>
      stop.leadId === change.leadId
        ? { ...stop, status: change.status, note: change.note === undefined ? stop.note : change.note }
        : stop,
    );
    return { ...day, stops };
  });
}

async function saveChange(change: StopChange): Promise<string | null> {
  try {
    const result = await setStopStatus(change);
    return result.ok ? null : result.error;
  } catch {
    // The request itself failed, which on the road means no signal.
    return OFFLINE_ERROR;
  }
}

/**
 * Records outcomes at once on screen and saves them behind it. A failed save puts the stop back and
 * offers to try again.
 *
 * @param savedDays - The days as the server last sent them
 * @returns The days with unsaved changes applied, and the two things a rep can record
 */
export function useStopOutcomes(savedDays: ItineraryDay[]) {
  const [days, applyOptimistic] = React.useOptimistic(savedDays, applyChange);

  const save = (stop: ItineraryStop, change: StopChange) => {
    React.startTransition(async () => {
      applyOptimistic(change);
      const error = await saveChange(change);
      if (!error) return;
      toast.error(`${stop.lead.name} was not saved`, {
        description: error,
        action: { label: "Try again", onClick: () => save(stop, change) },
      });
    });
  };

  const recordOutcome = (routeDayId: string, stop: ItineraryStop, status: VisitStatus) => {
    const target = { routeDayId, leadId: stop.leadId };
    save(stop, { ...target, status });
    const outcome = getOutcome(status);
    toastUndo(outcome ? `${stop.lead.name} ${outcome.confirmation}` : `${stop.lead.name} is planned again`, {
      onUndo: () => save(stop, { ...target, status: stop.status }),
    });
  };

  const saveNote = (routeDayId: string, stop: ItineraryStop, note: string) => {
    save(stop, { routeDayId, leadId: stop.leadId, status: stop.status, note: note.trim() || null });
  };

  return { days, recordOutcome, saveNote };
}
