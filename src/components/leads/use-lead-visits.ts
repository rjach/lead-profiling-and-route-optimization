"use client";

import * as React from "react";
import type { LeadVisit } from "@/server/types";

export type VisitsState =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "ready"; visits: LeadVisit[] };

interface LoadedVisits {
  key: string;
  state: VisitsState;
}

const LOADING: VisitsState = { status: "loading" };

async function fetchVisits(leadId: string, signal: AbortSignal): Promise<LeadVisit[]> {
  const response = await fetch(`/leads/${encodeURIComponent(leadId)}/visits`, { signal, cache: "no-store" });
  if (!response.ok) throw new Error(`Visits for lead ${leadId} answered ${response.status}`);
  return response.json();
}

/**
 * The visits planned for one lead. Loaded when its panel opens, so the list page stays light.
 *
 * @returns The state of the load and an action to try again
 */
export function useLeadVisits(leadId: string): { state: VisitsState; retry: () => void } {
  const [attempt, setAttempt] = React.useState(0);
  const [loaded, setLoaded] = React.useState<LoadedVisits | null>(null);
  const key = `${leadId}:${attempt}`;

  React.useEffect(() => {
    const controller = new AbortController();
    fetchVisits(leadId, controller.signal)
      .then((visits) => setLoaded({ key, state: { status: "ready", visits } }))
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ key, state: { status: "failed" } });
      });
    return () => controller.abort();
  }, [leadId, key]);

  const retry = React.useCallback(() => setAttempt((count) => count + 1), []);
  return { state: loaded?.key === key ? loaded.state : LOADING, retry };
}
