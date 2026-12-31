"use client";

import * as React from "react";
import { Ban, Check, Circle, NotebookPen, SkipForward } from "lucide-react";
import { FollowUpButton } from "@/components/follow-ups/follow-up-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { PlanLead, PlanRep, StopView, VisitStatus } from "@/server/types";
import { describeSale } from "@/components/itinerary/outcomes";
import { formatKm, formatMinutes, STATUS_LABEL } from "./format";
import { repCssColor } from "./rep-identity";

const NOTE_MAX_LENGTH = 500;
const REMOVED_LEAD_NAME = "Removed lead";

const STATUS_OPTIONS: { value: VisitStatus; label: string; icon: React.ReactNode }[] = [
  { value: "PLANNED", label: STATUS_LABEL.PLANNED, icon: <Circle aria-hidden /> },
  { value: "VISITED", label: STATUS_LABEL.VISITED, icon: <Check aria-hidden /> },
  { value: "SKIPPED", label: STATUS_LABEL.SKIPPED, icon: <SkipForward aria-hidden /> },
  { value: "NOT_INTERESTED", label: STATUS_LABEL.NOT_INTERESTED, icon: <Ban aria-hidden /> },
];

export interface StopItemProps {
  stop: StopView;
  /** Missing when the lead was deleted after the plan was made. */
  lead: PlanLead | undefined;
  rep: PlanRep;
  /** Also picked out on the map. */
  selected: boolean;
  onSelect: () => void;
  onChange: (change: Partial<Pick<StopView, "status" | "note">>) => void;
}

/** One stop: when, who, why it is worth going, and how it went. */
export function StopItem({ stop, lead, rep, selected, onSelect, onChange }: StopItemProps) {
  const name = lead?.name ?? REMOVED_LEAD_NAME;
  return (
    <li
      className={cn(
        "relative -mx-2 flex gap-3 rounded-control px-2 py-2.5 transition-colors duration-quick",
        selected ? "bg-fill" : "hover:bg-hover",
      )}
    >
      <OrderMark stop={stop} color={repCssColor(rep.color)} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start gap-2">
          <button
            type="button"
            aria-pressed={selected}
            onClick={onSelect}
            className="min-w-0 flex-1 text-left text-body font-medium text-fg outline-none after:absolute after:inset-0 after:rounded-control focus-visible:after:outline-2 focus-visible:after:outline-ring"
          >
            <span className="line-clamp-2">{name}</span>
          </button>
          <Select
            aria-label={`Status of ${name}`}
            size="sm"
            className="relative z-1 w-32 shrink-0 max-md:h-11"
            options={STATUS_OPTIONS}
            value={stop.status}
            onValueChange={(status) => onChange({ status })}
          />
        </div>
        <StopTimes stop={stop} />
        {stop.sale ? <p className="text-small font-medium text-success-text">{describeSale(stop.sale)}</p> : null}
        {lead ? (
          <p className="pt-0.5 text-small leading-5 text-fg-2">
            <Badge variant="band" band={lead.score.band} className="mr-2 align-bottom" />
            <span className="sr-only">priority. Why this stop: </span>
            {lead.score.reasons.join(". ")}
          </p>
        ) : null}
        <StopNote name={name} note={stop.note} onSave={(note) => onChange({ note })} />
        {lead ? (
          <FollowUpButton leadId={lead.id} leadName={name} repId={rep.id} className="z-1 -ml-2 self-start max-md:h-11" />
        ) : null}
      </div>
    </li>
  );
}

/** The place in the day. Fills with the rep's colour once visited, so progress shows down the column. */
function OrderMark({ stop, color }: { stop: StopView; color: string }) {
  const isVisited = stop.status === "VISITED";
  const isDropped = stop.status === "SKIPPED" || stop.status === "NOT_INTERESTED";
  return (
    <span
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-caption font-medium tabular transition-colors duration-fast",
        isVisited && "text-rep-fg",
        isDropped && "bg-fill-2 text-fg-3 line-through",
      )}
      style={
        isDropped
          ? undefined
          : isVisited
            ? { backgroundColor: color }
            : { color, backgroundColor: `color-mix(in oklab, ${color} 16%, transparent)` }
      }
    >
      {isVisited ? <Check className="size-3.5" aria-hidden /> : stop.order}
      {isVisited ? <span className="sr-only">{stop.order}</span> : null}
    </span>
  );
}

function StopTimes({ stop }: { stop: StopView }) {
  return (
    <p className="text-small text-fg-3">
      <span className="font-mono text-fg-2 tabular">
        {stop.start} to {stop.finish}
      </span>
      {stop.waitMinutes > 0 ? (
        <>
          , arrives <span className="font-mono tabular">{stop.arrive}</span> and waits {formatMinutes(stop.waitMinutes)}
        </>
      ) : (
        <>
          , after a <span className="font-mono tabular">{formatKm(stop.legKm)}</span> km drive
        </>
      )}
    </p>
  );
}

function StopNote({ name, note, onSave }: { name: string; note: string | null; onSave: (note: string | null) => void }) {
  const [editing, setEditing] = React.useState(false);
  const cancelled = React.useRef(false);
  const field = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    if (editing) field.current?.focus();
  }, [editing]);

  const startEditing = () => {
    cancelled.current = false;
    setEditing(true);
  };

  if (!editing) {
    return (
      <Button
        variant="ghost"
        size="sm"
        onClick={startEditing}
        aria-label={note ? `Edit note on ${name}: ${note}` : `Add a note on ${name}`}
        leadingIcon={<NotebookPen aria-hidden />}
        className={cn("z-1 -ml-2 h-auto min-h-7 max-w-full self-start whitespace-normal py-1 text-left", !note && "text-fg-3")}
      >
        {note ?? "Add note"}
      </Button>
    );
  }
  return (
    <Field label="Note" className="relative z-1 mt-1">
      <Textarea
        ref={field}
        defaultValue={note ?? ""}
        rows={2}
        maxLength={NOTE_MAX_LENGTH}
        placeholder="Ask for the owner. Wants carton samples."
        onBlur={(event) => {
          setEditing(false);
          const next = event.currentTarget.value.trim() || null;
          if (!cancelled.current && next !== note) onSave(next);
        }}
        onKeyDown={(event) => {
          const isSubmit = event.key === "Enter" && !event.shiftKey;
          if (!isSubmit && event.key !== "Escape") return;
          // Stops Escape from also closing the panel around this field.
          event.preventDefault();
          event.stopPropagation();
          cancelled.current = event.key === "Escape";
          event.currentTarget.blur();
        }}
      />
    </Field>
  );
}
