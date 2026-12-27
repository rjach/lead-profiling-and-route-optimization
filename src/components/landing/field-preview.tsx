"use client";

import * as React from "react";
import NumberFlow from "@number-flow/react";
import { MapPin, Phone } from "lucide-react";
import { cn } from "@/components/ui/cn";
import type { SampleStop } from "./sample-day";

type Outcome = "PLANNED" | "VISITED" | "SKIPPED" | "NOT_INTERESTED";

const OUTCOME_OPTIONS: { value: Exclude<Outcome, "PLANNED">; label: string }[] = [
  { value: "VISITED", label: "Visited" },
  { value: "SKIPPED", label: "Skipped" },
  { value: "NOT_INTERESTED", label: "Not interested" },
];

const OUTCOME_TONE: Record<Outcome, string> = {
  PLANNED: "text-fg-3",
  VISITED: "text-success-text",
  SKIPPED: "text-warning-text",
  NOT_INTERESTED: "text-fg-2",
};

const OUTCOME_LABEL: Record<Outcome, string> = {
  PLANNED: "Planned",
  VISITED: "Visited",
  SKIPPED: "Skipped",
  NOT_INTERESTED: "Not interested",
};

/** The first stop starts done, so the preview reads as a morning already under way. */
function initialOutcomes(stops: SampleStop[]): Record<string, Outcome> {
  return Object.fromEntries(stops.map((stop, index) => [stop.id, index === 0 ? "VISITED" : "PLANNED"]));
}

function StopLine({
  stop,
  outcome,
  open,
  onOpen,
  onOutcome,
}: {
  stop: SampleStop;
  outcome: Outcome;
  open: boolean;
  onOpen: () => void;
  onOutcome: (outcome: Outcome) => void;
}) {
  const done = outcome !== "PLANNED";
  return (
    <li className={cn("rounded-card transition-colors duration-quick", open ? "bg-surface shadow-thumb" : "hover:bg-hover")}>
      <button
        type="button"
        onClick={onOpen}
        aria-expanded={open}
        className="focus-ring flex w-full items-center gap-3 rounded-card px-3 py-2.5 text-left"
      >
        <span
          className={cn(
            "grid size-6 shrink-0 place-items-center rounded-full font-mono text-caption font-medium tabular",
            done ? "bg-accent text-accent-fg" : "bg-fill-2 text-fg",
          )}
        >
          {stop.order}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-small font-medium text-fg">{stop.trade}</span>
          <span className="block font-mono text-caption tabular text-fg-3">{stop.start}</span>
        </span>
        <span className={cn("shrink-0 text-caption font-medium", OUTCOME_TONE[outcome])}>{OUTCOME_LABEL[outcome]}</span>
      </button>
      {open ? (
        <div className="flex flex-col gap-2.5 px-3 pb-3">
          <div className="flex gap-2" aria-hidden>
            <span className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-control bg-fill text-caption font-medium text-fg-2">
              <Phone className="size-3.5" />
              Call
            </span>
            <span className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-control bg-fill text-caption font-medium text-fg-2">
              <MapPin className="size-3.5" />
              Directions
            </span>
          </div>
          <div role="group" aria-label={`Outcome for ${stop.trade}`} className="grid grid-cols-3 gap-1 rounded-control bg-fill p-0.5">
            {OUTCOME_OPTIONS.map((option) => {
              const pressed = outcome === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={pressed}
                  onClick={() => onOutcome(option.value)}
                  className={cn(
                    "focus-ring h-7 rounded-inner px-1 text-caption font-medium whitespace-nowrap transition-[background-color,color,box-shadow,transform] duration-quick ease-out active:scale-[0.97]",
                    pressed ? "bg-surface text-fg shadow-thumb" : "text-fg-2 hover:bg-hover hover:text-fg",
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </li>
  );
}

/**
 * A phone showing one rep's morning. The outcome buttons work, so a visitor can feel how quickly
 * a stop is recorded; nothing is saved.
 */
export function FieldPreview({ stops, returnTime }: { stops: SampleStop[]; returnTime: string }) {
  const [outcomes, setOutcomes] = React.useState(() => initialOutcomes(stops));
  const [openId, setOpenId] = React.useState<string | null>(stops[1]?.id ?? null);
  const done = stops.filter((stop) => outcomes[stop.id] !== "PLANNED").length;

  const record = (stop: SampleStop, outcome: Outcome) => {
    setOutcomes((current) => ({ ...current, [stop.id]: outcome }));
    // Move on to the next open stop, the way a rep works down the list.
    const next = stops.find((candidate) => candidate.order > stop.order && outcomes[candidate.id] === "PLANNED");
    setOpenId(next?.id ?? null);
  };

  return (
    <div className="mx-auto w-full max-w-[340px] rounded-[36px] bg-bg-subtle p-2.5 shadow-modal">
      <div className="overflow-hidden rounded-[28px] bg-bg">
        <div className="flex items-end justify-between px-4 pt-5 pb-3">
          <div>
            <p className="text-caption text-fg-3">Monday</p>
            <p className="text-title font-semibold text-fg">Your stops</p>
          </div>
          <p className="text-small text-fg-2" aria-live="polite">
            <NumberFlow value={done} className="font-mono tabular text-fg" /> of {stops.length} done
          </p>
        </div>
        <div className="mx-4 h-1 overflow-hidden rounded-full bg-fill-2" aria-hidden>
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-medium ease-out"
            style={{ width: `${(done / stops.length) * 100}%` }}
          />
        </div>
        <ol className="flex flex-col gap-1 p-2 pt-3">
          {stops.map((stop) => (
            <StopLine
              key={stop.id}
              stop={stop}
              outcome={outcomes[stop.id]}
              open={openId === stop.id}
              onOpen={() => setOpenId((current) => (current === stop.id ? null : stop.id))}
              onOutcome={(outcome) => record(stop, outcome)}
            />
          ))}
        </ol>
        <p className="px-4 pt-1 pb-5 text-caption text-fg-3">
          Back at the office by <span className="font-mono tabular text-fg-2">{returnTime}</span>
        </p>
      </div>
    </div>
  );
}
