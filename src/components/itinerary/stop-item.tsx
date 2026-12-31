"use client";

import * as React from "react";
import { FollowUpButton } from "@/components/follow-ups/follow-up-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import type { Day, SaleInput, VisitStatus } from "@/server/types";
import type { ItineraryStop } from "./itinerary-data";
import { describeHours, formatDistance } from "./itinerary-format";
import { getOutcome, getSaleOutcome } from "./outcomes";
import { SaleResult } from "./sale-result";
import { OutcomeButtons, ReachButtons } from "./stop-actions";
import { StopMarker } from "./stop-marker";
import { StopNote } from "./stop-note";
import { TimelineRow } from "./timeline-row";
import { VisitLockContext } from "./visit-lock";

/** Already said by the call button. */
const PHONE_REASON = "Phone number listed";

interface StopItemProps {
  canSchedule?: boolean;
  /** Scroll target for a tap on the map. */
  id: string;
  stop: ItineraryStop;
  date: Day;
  repId: string;
  color: string;
  isNext: boolean;
  isSelected: boolean;
  onSelect: () => void;
  onRecord: (status: VisitStatus) => void;
  onSaveNote: (note: string) => void;
  onSaveSale: (sale: SaleInput | null) => void;
}

/** Under this the two leads share a building, and "0 m" would read like a mistake. */
const SAME_PLACE_KM = 0.01;

function describeLeg({ order, legKm }: ItineraryStop): string {
  const origin = order === 1 ? "the office" : `stop ${order - 1}`;
  return legKm < SAME_PLACE_KM ? `Same place as ${origin}` : `${formatDistance(legKm)} from ${origin}`;
}

/** Folds away without leaving the page, so a recorded stop closes smoothly and undo reopens it. */
function Fold({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <div
      inert={!open}
      className={cn(
        "motion-move grid transition-[grid-template-rows,opacity] duration-fast ease-out",
        open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
      )}
    >
      {/* The negative margin gives focus rings room inside the clipped area. */}
      <div className="-m-1 min-h-0 overflow-hidden p-1">{children}</div>
    </div>
  );
}

function StopDetails({ stop, date }: { stop: ItineraryStop; date: Day }) {
  const { lead, waitMinutes, arrive, start, note } = stop;
  const reasons = lead.score.reasons.filter((reason) => reason !== PHONE_REASON);
  return (
    <div className="flex flex-col gap-0.5 pt-1 text-body text-fg-2">
      {reasons.map((reason) => (
        <p key={reason}>{reason}</p>
      ))}
      <p>{describeHours(lead.openingHours, date)}</p>
      {waitMinutes > 0 ? (
        <p className="text-warning-text">
          Arrive {arrive}, wait {waitMinutes} min until {start}
        </p>
      ) : null}
      {note ? <p className="break-words whitespace-pre-line text-fg">Note: {note}</p> : null}
    </div>
  );
}

/** One stop on the timeline: when, who, why, how to reach them, and how it went. */
export function StopItem(props: StopItemProps) {
  const { id, stop, date, repId, color, isNext, isSelected, onSelect, onRecord, onSaveNote, onSaveSale } = props;
  const { lead, order } = stop;
  const outcome = getOutcome(stop.status);
  // A recorded sale says more than "Visited", so it takes the badge.
  const badge = stop.sale ? getSaleOutcome(stop.sale.outcome) : outcome;
  const isLocked = React.useContext(VisitLockContext).status !== "open";
  const followUpButton = props.canSchedule !== false ? (
    <FollowUpButton leadId={stop.leadId} leadName={lead.name} repId={repId} className="h-11 sm:h-7" />
  ) : null;
  return (
    <TimelineRow
      id={id}
      marker={
        <StopMarker
          order={order}
          status={stop.status}
          color={color}
          leadName={lead.name}
          isSelected={isSelected}
          onSelect={onSelect}
        />
      }
    >
      <div className="flex min-h-7 flex-wrap items-center gap-x-2">
        <span className="tabular font-mono text-title font-medium text-fg">{stop.start}</span>
        <span className="text-small text-fg-3">{describeLeg(stop)}</span>
        {badge ? (
          <Badge variant={badge.badge} className="ml-auto">
            {badge.label}
          </Badge>
        ) : isNext ? (
          <Badge variant="info" className="ml-auto">
            Next
          </Badge>
        ) : null}
      </div>
      <h3 className={cn("text-title font-semibold break-words", outcome ? "text-fg-2" : "text-fg")}>{lead.name}</h3>
      {lead.address ? <p className="line-clamp-2 text-body text-fg-3">{lead.address}</p> : null}
      <Fold open={!outcome}>
        <StopDetails stop={stop} date={date} />
        <div className="flex flex-col gap-2 pt-3">
          <ReachButtons lead={lead} />
          <OutcomeButtons leadName={lead.name} isNext={isNext} onPick={onRecord} />
          <div className="-ml-2.5">{followUpButton}</div>
        </div>
      </Fold>
      <Fold open={outcome !== null}>
        {stop.status === "VISITED" ? (
          <SaleResult leadName={lead.name} sale={stop.sale} disabled={isLocked} onSave={onSaveSale} />
        ) : null}
        <StopNote leadName={lead.name} note={stop.note} onSave={onSaveNote}>
          <Button
            size="sm"
            variant="ghost"
            className="h-11 sm:h-7"
            disabled={isLocked}
            onClick={() => onRecord("PLANNED")}
          >
            Change outcome
          </Button>
          {followUpButton}
        </StopNote>
      </Fold>
    </TimelineRow>
  );
}
