"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Smartphone } from "lucide-react";
import { DetailPanel } from "@/components/shell";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import type { Day } from "@/server/types";
import { DayDetails, type DayDetailsProps } from "./day-details";
import { fullDay } from "./format";
import { RepAvatar } from "./rep-identity";

export const itineraryHref = (planId: string, repId: string, date: Day) => `/itinerary/${planId}/${repId}?date=${date}`;

export interface DayPanelProps extends DayDetailsProps {
  open: boolean;
  date: Day;
  onClose: () => void;
  onPreviousDay: (() => void) | null;
  onNextDay: (() => void) | null;
}

/** The selected day beside the calendar and the map. */
export function DayPanel({ open, date, onClose, onPreviousDay, onNextDay, ...details }: DayPanelProps) {
  const { plan, rep } = details;
  return (
    <DetailPanel
      open={open}
      onOpenChange={(next) => (next ? undefined : onClose())}
      title={
        <span className="flex items-center gap-2">
          <RepAvatar rep={rep} size="xs" aria-hidden />
          <span className="truncate">{rep.name}</span>
        </span>
      }
      description={fullDay(date)}
      actions={
        <>
          <IconButton label="Previous day" size="sm" disabled={!onPreviousDay} onClick={() => onPreviousDay?.()}>
            <ChevronLeft aria-hidden />
          </IconButton>
          <IconButton label="Next day" size="sm" disabled={!onNextDay} onClick={() => onNextDay?.()}>
            <ChevronRight aria-hidden />
          </IconButton>
        </>
      }
      footer={
        <Button
          variant="secondary"
          className="w-full"
          leadingIcon={<Smartphone aria-hidden />}
          nativeButton={false}
          render={<Link href={itineraryHref(plan.id, rep.id, date)} />}
        >
          Open what {rep.name.split(" ")[0]} sees
        </Button>
      }
    >
      {/* A new day starts from the top with no note half open. */}
      <DayDetails key={`${rep.id}:${date}`} {...details} />
    </DetailPanel>
  );
}
