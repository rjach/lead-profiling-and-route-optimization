import { Ban, Check, SkipForward, type LucideIcon } from "lucide-react";
import type { BadgeVariant } from "@/components/ui/badge";
import type { VisitStatus } from "@/server/types";

export type Outcome = Exclude<VisitStatus, "PLANNED">;

export type OutcomeInfo = {
  status: Outcome;
  label: string;
  icon: LucideIcon;
  badge: BadgeVariant;
  /** Marker classes on the timeline once this outcome is recorded. */
  markerClass: string;
  /** Finishes the toast: "Hotel Shanker …". */
  confirmation: string;
};

/** What a rep can record at a stop, in the order of the buttons. */
export const OUTCOMES: readonly OutcomeInfo[] = [
  {
    status: "VISITED",
    label: "Visited",
    icon: Check,
    badge: "success",
    markerClass: "bg-success-subtle text-success-text",
    confirmation: "marked as visited",
  },
  {
    status: "SKIPPED",
    label: "Skipped",
    icon: SkipForward,
    badge: "warning",
    markerClass: "bg-warning-subtle text-warning-text",
    confirmation: "skipped",
  },
  {
    status: "NOT_INTERESTED",
    label: "Not interested",
    icon: Ban,
    badge: "neutral",
    markerClass: "bg-fill-2 text-fg-2",
    confirmation: "marked as not interested",
  },
];

/** @returns The outcome's label and look, or null while the visit is still planned */
export function getOutcome(status: VisitStatus): OutcomeInfo | null {
  return OUTCOMES.find((outcome) => outcome.status === status) ?? null;
}
