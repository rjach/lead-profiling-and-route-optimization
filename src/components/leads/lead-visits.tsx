"use client";

import Link from "next/link";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { LeadVisit, VisitStatus } from "@/server/types";
import { describeSale, getSaleOutcome } from "@/components/itinerary/outcomes";
import { useLeadVisits } from "./use-lead-visits";

const STATUS: Record<VisitStatus, { label: string; variant: Exclude<BadgeVariant, "band"> }> = {
  PLANNED: { label: "Planned", variant: "info" },
  VISITED: { label: "Visited", variant: "success" },
  SKIPPED: { label: "Skipped", variant: "neutral" },
  NOT_INTERESTED: { label: "Not interested", variant: "warning" },
};

// Plan days are plain calendar days, so they are read and written in UTC.
const dayFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function VisitRow({ visit }: { visit: LeadVisit }) {
  const status = STATUS[visit.status] ?? STATUS.PLANNED;
  // A recorded sale says more than "Visited", so it takes the badge and its details join the second line.
  const sale = visit.sale ? getSaleOutcome(visit.sale.outcome) : null;
  const badge = sale ? { label: sale.label, variant: sale.badge as Exclude<BadgeVariant, "band"> } : status;
  return (
    <li>
      <Link
        href={`/plans/${visit.planId}`}
        className="focus-ring -mx-2 flex items-center gap-3 rounded-control px-2 py-2 transition-colors duration-quick hover:bg-hover"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-body text-fg">
            {dayFormat.format(new Date(visit.date))}, <span className="font-mono text-small tabular">{visit.start}</span>
          </span>
          <span className="truncate text-caption text-fg-3">
            {visit.repName}, {visit.planName}
          </span>
          {visit.sale ? <span className="truncate text-caption text-fg-2">{describeSale(visit.sale)}</span> : null}
        </span>
        <Badge variant={badge.variant}>{badge.label}</Badge>
      </Link>
    </li>
  );
}

/** Every visit planned for a lead, across plans. */
export function LeadVisits({ leadId }: { leadId: string }) {
  const { state, retry } = useLeadVisits(leadId);
  if (state.status === "loading") {
    return (
      <div className="flex h-9 flex-col justify-center gap-2" aria-busy>
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-2.5 w-28" />
      </div>
    );
  }
  if (state.status === "failed") {
    return (
      <p className="flex items-center gap-2 text-body text-fg-2" role="alert">
        The visits did not load.
        <Button size="sm" onClick={retry}>
          Try again
        </Button>
      </p>
    );
  }
  if (state.visits.length === 0) return <p className="text-body text-fg-2">Not planned yet</p>;
  return (
    <ul className="-my-2 flex flex-col">
      {state.visits.map((visit) => (
        <VisitRow key={`${visit.planId}-${visit.repId}-${visit.date}-${visit.start}`} visit={visit} />
      ))}
    </ul>
  );
}
