"use client";

import * as React from "react";
import { Virtuoso } from "react-virtuoso";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import type { BacklogReason, PlanLead, PlanView } from "@/server/types";
import { BACKLOG_REASON_LABEL, formatCount, plural } from "./format";

const REASONS = Object.keys(BACKLOG_REASON_LABEL) as BacklogReason[];
const ROW_HEIGHT = 56;
const MAX_LIST_HEIGHT = 560;

type BacklogRow = { lead: PlanLead; reason: BacklogReason };

/** Backlog entries whose lead still exists, best leads first. */
function toRows(plan: PlanView): BacklogRow[] {
  return plan.backlog
    .flatMap(({ leadId, reason }) => {
      const lead = plan.leads[leadId];
      return lead ? [{ lead, reason }] : [];
    })
    .sort((a, b) => b.lead.score.points - a.lead.score.points || a.lead.name.localeCompare(b.lead.name));
}

/** The leads worth a visit that did not get one, and why. Pick a reason to narrow the list. */
export function Backlog({ plan }: { plan: PlanView }) {
  const [reason, setReason] = React.useState<BacklogReason | null>(null);
  const rows = React.useMemo(() => toRows(plan), [plan]);
  const shownRows = reason === null ? rows : rows.filter((row) => row.reason === reason);

  // Under a filter every row has the same reason, so the address says more.
  const hasMixedReasons = new Set(shownRows.map((row) => row.reason)).size > 1;

  if (rows.length === 0) {
    return (
      <EmptyState title="Nobody is left out" description="Every lead worth a visit has a slot in this plan." />
    );
  }
  return (
    <section aria-labelledby="backlog-title" className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 id="backlog-title" className="text-title font-semibold text-fg">
          {plural(rows.length, "lead")} left out
        </h2>
        <p className="text-body text-fg-2">Worth a visit, but without a slot in this plan.</p>
      </div>
      <div role="group" aria-label="Filter by reason" className="-mx-2 flex flex-col">
        {REASONS.map((each) => {
          const count = rows.filter((row) => row.reason === each).length;
          if (count === 0) return null;
          return (
            <button
              key={each}
              type="button"
              aria-pressed={reason === each}
              onClick={() => setReason(reason === each ? null : each)}
              className="focus-ring flex h-8 items-center justify-between gap-3 rounded-control px-2 text-left text-body text-fg-2 transition-colors duration-quick hover:bg-hover hover:text-fg aria-pressed:bg-fill-2 aria-pressed:text-fg max-md:h-11"
            >
              {BACKLOG_REASON_LABEL[each]}
              <span className="font-mono text-fg tabular">{formatCount(count)}</span>
            </button>
          );
        })}
      </div>
      <Virtuoso
        key={reason ?? "all"}
        data={shownRows}
        fixedItemHeight={ROW_HEIGHT}
        style={{ height: Math.min(MAX_LIST_HEIGHT, shownRows.length * ROW_HEIGHT) }}
        className="overscroll-contain"
        computeItemKey={(_, row) => row.lead.id}
        itemContent={(_, { lead, reason: why }) => (
          <BacklogItem lead={lead} detail={hasMixedReasons ? BACKLOG_REASON_LABEL[why] : (lead.address ?? "No address on file")} />
        )}
      />
    </section>
  );
}

function BacklogItem({ lead, detail }: { lead: PlanLead; detail: string }) {
  return (
    <div className="flex h-14 items-center gap-3 border-b border-line">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body font-medium text-fg">{lead.name}</span>
        <span className="truncate text-small text-fg-3">{detail}</span>
      </div>
      <Badge variant="band" band={lead.score.band} />
    </div>
  );
}
