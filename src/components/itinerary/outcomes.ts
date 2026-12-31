import { Ban, Check, SkipForward, type LucideIcon } from "lucide-react";
import type { BadgeVariant } from "@/components/ui/badge";
import { formatMoney } from "@/lib/money";
import type { SaleOutcome, SaleView, VisitStatus } from "@/server/types";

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

export type SaleOutcomeInfo = {
  outcome: SaleOutcome;
  label: string;
  badge: BadgeVariant;
  /** Finishes the toast: "Hotel Shanker …". */
  confirmation: string;
};

/** How far a visit got toward a sale, weakest first, in the order of the chips. */
export const SALE_OUTCOMES: readonly SaleOutcomeInfo[] = [
  { outcome: "INTERESTED", label: "Interested", badge: "info", confirmation: "is interested" },
  { outcome: "SAMPLE_LEFT", label: "Sample left", badge: "info", confirmation: "has a sample" },
  { outcome: "ORDER_PLACED", label: "Order placed", badge: "success", confirmation: "placed an order" },
];

/** @returns The sale outcome's label and look */
export function getSaleOutcome(outcome: SaleOutcome): SaleOutcomeInfo {
  return SALE_OUTCOMES.find((each) => each.outcome === outcome) ?? SALE_OUTCOMES[0];
}

/**
 * One line that sums up a recorded sale.
 *
 * @returns "Order placed, NPR 12,500, with Ram Shrestha"
 */
export function describeSale(sale: SaleView): string {
  const parts = [getSaleOutcome(sale.outcome).label];
  if (sale.orderValue !== null) parts.push(formatMoney(sale.orderValue));
  if (sale.contactName) parts.push(`with ${sale.contactName}`);
  return parts.join(", ");
}
