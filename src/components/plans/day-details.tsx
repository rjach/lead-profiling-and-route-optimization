"use client";

import * as React from "react";
import { EmptyState } from "@/components/ui/empty-state";
import type { PlanRep, PlanView, RouteDayView } from "@/server/types";
import { formatKm, formatMinutes } from "./format";
import { StopItem } from "./stop-item";
import type { ChangeStop } from "./use-stop-statuses";

export interface DayDetailsProps {
  plan: PlanView;
  rep: PlanRep;
  routeDay: RouteDayView | undefined;
  changeStop: ChangeStop;
  selectedLeadId: string | null;
  onSelectLead: (leadId: string) => void;
}

/** One rep's day: what it adds up to, then every stop in order. */
export function DayDetails({ plan, rep, routeDay, changeStop, selectedLeadId, onSelectLead }: DayDetailsProps) {
  if (!routeDay || routeDay.stops.length === 0) {
    return (
      <EmptyState
        className="pt-6"
        title="Nothing planned this day"
        description="The leads worth a visit were placed on other days, or none of them open during this shift."
      />
    );
  }
  const { totals } = routeDay;
  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-3 gap-x-4 gap-y-3">
        <DayTotal label="Visits" value={totals.visits} />
        <DayTotal label="Points" value={totals.points} />
        <DayTotal label="Back at" value={totals.returnTime} />
        <DayTotal label="Distance" value={`${formatKm(totals.km)} km`} />
        <DayTotal label="Driving" value={formatMinutes(totals.driveMinutes)} />
        <DayTotal label="Waiting" value={formatMinutes(totals.waitMinutes)} />
      </dl>
      <ol className="flex flex-col gap-1">
        {routeDay.stops.map((stop) => (
          <StopItem
            key={stop.leadId}
            stop={stop}
            lead={plan.leads[stop.leadId]}
            rep={rep}
            selected={selectedLeadId === stop.leadId}
            onSelect={() => onSelectLead(stop.leadId)}
            onChange={(change) => changeStop(routeDay, stop, change)}
          />
        ))}
      </ol>
    </div>
  );
}

function DayTotal({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-caption text-fg-3">{label}</dt>
      <dd className="truncate font-mono text-body font-medium text-fg tabular">{value}</dd>
    </div>
  );
}
