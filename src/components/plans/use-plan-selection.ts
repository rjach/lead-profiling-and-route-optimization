"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { Day, PlanView } from "@/server/types";

export type PlanScreen = "schedule" | "coverage";

export type PlanSelection = {
  /** Null shows every rep. */
  repId: string | null;
  /** Null shows the whole plan. */
  date: Day | null;
  screen: PlanScreen;
};

type SelectionChange = Partial<PlanSelection>;

/**
 * What the plan screen is looking at, kept in the URL (`?rep=&date=&view=`) so
 * a view can be shared and the back button works. The URL is changed on the
 * client only: the plan is already loaded, so there is nothing to ask the server.
 */
export function usePlanSelection(plan: Pick<PlanView, "reps" | "days">) {
  const pathname = usePathname();
  const params = useSearchParams();

  const requestedRep = params.get("rep");
  const requestedDate = params.get("date");
  const selection: PlanSelection = {
    repId: plan.reps.some((rep) => rep.id === requestedRep) ? requestedRep : null,
    date: requestedDate && plan.days.includes(requestedDate) ? requestedDate : null,
    screen: params.get("view") === "coverage" ? "coverage" : "schedule",
  };

  const select = React.useCallback(
    (change: SelectionChange) => {
      const next = new URLSearchParams(window.location.search);
      const write = (key: string, value: string | null | undefined) => {
        if (value === undefined) return;
        if (value === null) next.delete(key);
        else next.set(key, value);
      };
      write("rep", change.repId);
      write("date", change.date);
      write("view", change.screen === "schedule" ? null : change.screen);
      const query = next.toString();
      window.history.pushState(null, "", query ? `${pathname}?${query}` : pathname);
    },
    [pathname],
  );

  return { selection, select };
}
