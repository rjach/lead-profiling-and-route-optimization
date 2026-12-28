"use client";

import * as React from "react";
import { PLAN_RULES_BY_SHIFT } from "@/lib/config";
import { Spinner } from "@/components/ui/spinner";
import type { Day, PlanForecast, PlanHorizon, PlanShift, TravelMode } from "@/server/types";
import { fullDay, plural } from "./format";

/** Long enough that clicking through several reps asks the server once, short enough to feel live. */
const FORECAST_DEBOUNCE_MS = 350;

export interface ForecastInput {
  startDate: Day;
  horizon: PlanHorizon;
  /** Working days of a CUSTOM plan. */
  dayCount: number | null;
  shift: PlanShift;
  travelMode: TravelMode;
  repIds: readonly string[];
}

export type ForecastState =
  | { status: "idle" }
  | { status: "loading"; previous: PlanForecast | null }
  | { status: "ready"; forecast: PlanForecast }
  | { status: "failed" };

function forecastUrl({ startDate, horizon, dayCount, shift, travelMode, repIds }: ForecastInput): string {
  const query = new URLSearchParams({ startDate, horizon, shift, travelMode, repIds: repIds.join(",") });
  if (horizon === "CUSTOM" && dayCount !== null) query.set("dayCount", String(dayCount));
  return `/plans/forecast?${query}`;
}

type ForecastAnswer = { url: string; forecast: PlanForecast } | { url: string; forecast: null };

/**
 * Asks the planner what the form's current choices would make, before anything is saved. A
 * change cancels the request in flight, so an older answer never replaces a newer one. While a
 * new answer is on its way, the last good one stays available so the panel does not jump.
 */
export function usePlanForecast(input: ForecastInput, enabled: boolean): ForecastState {
  const [answer, setAnswer] = React.useState<ForecastAnswer | null>(null);
  const [lastGood, setLastGood] = React.useState<PlanForecast | null>(null);
  const url = enabled && input.repIds.length > 0 ? forecastUrl(input) : null;

  React.useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error(`Forecast request failed with ${response.status}`);
        const forecast = (await response.json()) as PlanForecast;
        setAnswer({ url, forecast });
        setLastGood(forecast);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.warn("Plan forecast unavailable", error);
        setAnswer({ url, forecast: null });
      }
    }, FORECAST_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [url]);

  if (!url) return { status: "idle" };
  if (answer?.url !== url) return { status: "loading", previous: lastGood };
  return answer.forecast ? { status: "ready", forecast: answer.forecast } : { status: "failed" };
}

const hoursFormat = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });
const formatHours = (hours: number) => `${hoursFormat.format(hours)} h`;

interface PlanEstimateProps {
  state: ForecastState;
  repCount: number;
  dayCount: number;
  shift: PlanShift;
}

/**
 * The answer to "how long will the team take?", shown before the plan is made. Falls back to the
 * plain capacity sum while the planner is working or when it cannot be reached.
 */
export function PlanEstimate({ state, repCount, dayCount, shift }: PlanEstimateProps) {
  if (repCount === 0) return <p>Pick at least one rep to see how long the work will take.</p>;
  const forecast = latestForecast(state);
  if (!forecast) {
    return (
      <div className="flex items-start gap-2.5">
        {state.status === "loading" ? <Spinner size={14} className="mt-0.5 shrink-0" /> : null}
        <Capacity repCount={repCount} dayCount={dayCount} shift={shift} failed={state.status === "failed"} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1 transition-opacity duration-fast data-stale:opacity-60" data-stale={state.status === "loading" ? "" : undefined}>
      <p>
        <span className="font-medium text-fg">{plural(forecast.visits, "visit")}</span> in {plural(forecast.dayCount, "working day")}, about{" "}
        <span className="font-mono tabular-nums text-fg">{formatHours(forecast.hoursPerRep)}</span> out for each rep.
      </p>
      <p>
        <Completion forecast={forecast} />
      </p>
    </div>
  );
}

function Completion({ forecast }: { forecast: PlanForecast }) {
  if (forecast.eligibleLeads === 0) return <>No high or medium leads are free to plan right now.</>;
  if (forecast.finishesOn) {
    return (
      <>
        Every one of the {plural(forecast.eligibleLeads, "open lead")} is visited by{" "}
        <span className="font-medium text-fg">{fullDay(forecast.finishesOn)}</span>.
      </>
    );
  }
  const coverage = `${Math.round(forecast.coveragePercent)}%`;
  if (forecast.workingDaysToCoverAll === null) {
    return <>This covers <span className="font-mono tabular-nums text-fg">{coverage}</span> of {plural(forecast.eligibleLeads, "open lead")}.</>;
  }
  return (
    <>
      This covers <span className="font-mono tabular-nums text-fg">{coverage}</span> of {plural(forecast.eligibleLeads, "open lead")}. Visiting all
      of them would take this team about <span className="font-medium text-fg">{plural(forecast.workingDaysToCoverAll, "working day")}</span>.
    </>
  );
}

function Capacity({ repCount, dayCount, shift, failed }: { repCount: number; dayCount: number; shift: PlanShift; failed: boolean }) {
  const maxVisits = repCount * dayCount * PLAN_RULES_BY_SHIFT[shift].maxStopsPerDay;
  return (
    <p>
      {plural(repCount, "rep")}, {plural(dayCount, "working day")}, up to <span className="font-medium text-fg">{plural(maxVisits, "visit")}</span>.{" "}
      {failed ? "The time estimate is not available right now." : "Working out how long it takes."}
    </p>
  );
}

/** One rep's share of the forecast, for the rep list: visits and hours out across the plan. */
export function repShare(forecast: PlanForecast | null, repId: string): React.ReactNode {
  const share = forecast?.perRep.find((rep) => rep.repId === repId);
  if (!share) return null;
  return (
    <span className="font-mono text-caption tabular-nums">
      {plural(share.visits, "visit")} · {formatHours(share.hours)}
    </span>
  );
}

/** The newest forecast the form can show, even while a fresher one is on its way. */
export function latestForecast(state: ForecastState): PlanForecast | null {
  if (state.status === "ready") return state.forecast;
  return state.status === "loading" ? state.previous : null;
}
