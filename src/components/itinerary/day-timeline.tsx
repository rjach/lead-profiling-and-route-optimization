"use client";

import * as React from "react";
import { Building2 } from "lucide-react";
import { toThemeColor } from "@/components/map/map-colors";
import type { SaleInput, VisitStatus } from "@/server/types";
import type { Itinerary, ItineraryDay, ItineraryStop } from "./itinerary-data";
import { StopItem } from "./stop-item";
import { TimelineRow } from "./timeline-row";

interface DayTimelineProps {
  canSchedule?: boolean;
  day: ItineraryDay;
  itinerary: Itinerary;
  selectedLeadId: string | null;
  onSelect: (leadId: string) => void;
  onRecord: (stop: ItineraryStop, status: VisitStatus) => void;
  onSaveNote: (stop: ItineraryStop, note: string) => void;
  onSaveSale: (stop: ItineraryStop, sale: SaleInput | null) => void;
}

/** @returns The DOM id of a stop, so a tap on the map can scroll to it */
export function stopElementId(leadId: string): string {
  return `stop-${leadId}`;
}

function OfficeRow({ time, text, isLast }: { time: string; text: string; isLast?: boolean }) {
  return (
    <TimelineRow
      isLast={isLast}
      marker={
        <span className="grid size-7 place-items-center rounded-control bg-fg text-bg">
          <Building2 className="size-4" aria-hidden />
        </span>
      }
    >
      <p className="flex min-h-7 items-center gap-2">
        <span className="tabular font-mono text-title font-medium text-fg">{time}</span>
        <span className="text-body text-fg-2">{text}</span>
      </p>
    </TimelineRow>
  );
}

/** The day in driving order, from leaving the office to being back. */
export function DayTimeline({ day, itinerary, selectedLeadId, onSelect, onRecord, onSaveNote, onSaveSale, canSchedule = true }: DayTimelineProps) {
  const nextLeadId = day.stops.find((stop) => stop.status === "PLANNED")?.leadId;
  return (
    <ol aria-label="Stops in order" className="flex flex-col">
      <OfficeRow time={itinerary.shiftStart} text="Leave the office" />
      {day.stops.map((stop) => (
        <StopItem
          canSchedule={canSchedule}
          key={stop.leadId}
          id={stopElementId(stop.leadId)}
          stop={stop}
          date={day.date}
          repId={itinerary.rep.id}
          color={toThemeColor(itinerary.rep.color)}
          isNext={stop.leadId === nextLeadId}
          isSelected={stop.leadId === selectedLeadId}
          onSelect={() => onSelect(stop.leadId)}
          onRecord={(status) => onRecord(stop, status)}
          onSaveNote={(note) => onSaveNote(stop, note)}
          onSaveSale={(sale) => onSaveSale(stop, sale)}
        />
      ))}
      {day.totals ? <OfficeRow isLast time={day.totals.returnTime} text="Back at the office" /> : null}
    </ol>
  );
}
