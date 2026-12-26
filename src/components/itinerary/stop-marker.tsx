"use client";

import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/components/ui/cn";
import type { VisitStatus } from "@/server/types";
import { getOutcome } from "./outcomes";

const SWAP = { duration: 0.2, ease: [0.23, 1, 0.32, 1] } as const;
const HIDDEN = { opacity: 0, scale: 0.8, filter: "blur(2px)" };
const SHOWN = { opacity: 1, scale: 1, filter: "blur(0px)" };

interface StopMarkerProps {
  order: number;
  status: VisitStatus;
  /** CSS colour of the rep, the same as on the map. */
  color: string;
  leadName: string;
  isSelected: boolean;
  onSelect: () => void;
}

/** The stop's number on the timeline. It turns into the outcome's icon, and tapping it finds the stop on the map. */
export function StopMarker({ order, status, color, leadName, isSelected, onSelect }: StopMarkerProps) {
  const outcome = getOutcome(status);
  const Icon = outcome?.icon;
  return (
    <button
      type="button"
      aria-label={`Show stop ${order}, ${leadName}, on the map`}
      aria-pressed={isSelected}
      onClick={onSelect}
      style={outcome ? undefined : { backgroundColor: color }}
      className={cn(
        "focus-ring touch-target relative z-1 grid size-7 shrink-0 place-items-center rounded-full",
        "transition-[background-color,color,box-shadow] duration-fast",
        outcome ? outcome.markerClass : "text-rep-fg",
        isSelected && "ring-2 ring-fg ring-offset-2 ring-offset-bg",
      )}
    >
      <AnimatePresence initial={false}>
        <motion.span
          key={status}
          // Both faces share one grid cell, so the leaving one fades in place.
          className="tabular col-start-1 row-start-1 grid place-items-center text-small font-semibold [&_svg]:size-3.5"
          initial={HIDDEN}
          animate={SHOWN}
          exit={HIDDEN}
          transition={SWAP}
        >
          {Icon ? <Icon aria-hidden /> : order}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
