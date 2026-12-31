"use client";

import * as React from "react";
import { toast, toastUndo } from "@/components/ui/toaster";
import { setStopStatus } from "@/server/plan-actions";
import type { PlanView, RouteDayView, SaleView, StopView, VisitStatus } from "@/server/types";
import { STATUS_LABEL } from "./format";

/** `sale` is only sent to put one back on undo; otherwise the server keeps or drops it by status. */
type StopChange = { routeDayId: string; leadId: string; status: VisitStatus; note: string | null; sale?: SaleView | null };

/** The sale the screen shows until the server answers: only a visited stop keeps one. */
function previewSale(change: StopChange, current: SaleView | null): SaleView | null {
  if (change.status !== "VISITED") return null;
  return change.sale === undefined ? current : change.sale;
}

export type ChangeStop = (routeDay: RouteDayView, stop: StopView, change: Partial<Pick<StopView, "status" | "note">>) => void;

function applyChange(routeDays: RouteDayView[], change: StopChange): RouteDayView[] {
  return routeDays.map((day) => {
    if (day.id !== change.routeDayId) return day;
    const stops = day.stops.map((stop) =>
      stop.leadId === change.leadId ? { ...stop, status: change.status, note: change.note, sale: previewSale(change, stop.sale) } : stop,
    );
    return { ...day, stops };
  });
}

/**
 * The plan's route days with visit changes shown at once. When the server says
 * no, React drops the optimistic value by itself and a toast says what happened.
 */
export function useStopStatuses(plan: PlanView): { routeDays: RouteDayView[]; changeStop: ChangeStop } {
  const [routeDays, showChange] = React.useOptimistic(plan.routeDays, applyChange);

  const save = (change: StopChange, onSaved?: () => void) => {
    React.startTransition(async () => {
      showChange(change);
      try {
        const result = await setStopStatus({ ...change, sale: change.sale ?? undefined });
        if (result.ok) onSaved?.();
        else toast.error("The visit was not saved", { description: result.error });
      } catch {
        toast.error("The visit was not saved", { description: "Check your connection and try again." });
      }
    });
  };

  const changeStop: ChangeStop = (routeDay, stop, change) => {
    const before: StopChange = { routeDayId: routeDay.id, leadId: stop.leadId, status: stop.status, note: stop.note };
    const after: StopChange = { ...before, ...change };
    save(after, () => {
      if (after.status === before.status) return;
      const name = plan.leads[stop.leadId]?.name ?? "Visit";
      toastUndo(`${name} marked ${STATUS_LABEL[after.status].toLowerCase()}`, {
        // Leaving VISITED clears the sale, so undo sends the old one back.
        onUndo: () => save({ ...after, status: before.status, sale: stop.sale }),
      });
    });
  };

  return { routeDays, changeStop };
}
