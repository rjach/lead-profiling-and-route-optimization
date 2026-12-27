"use client";

import * as React from "react";
import { Virtuoso } from "react-virtuoso";
import { LeadMap } from "@/components/map/lead-map";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";
import type { LeadView, OfficeView } from "@/server/types";
import { shortenAddress } from "./lead-filters";
import { toMapLead } from "./map-lead";
import { useElementWidth } from "./use-element-width";
import { useRowKeys } from "./use-row-keys";

const LIST_ROW_HEIGHT = 56;
/** Under this the map takes the whole width. */
const LIST_FROM_PX = 720;

function LeadListRow({ lead, selected, onOpen }: { lead: LeadView; selected: boolean; onOpen: (id: string) => void }) {
  const address = shortenAddress(lead.address);
  return (
    <button
      type="button"
      aria-current={selected || undefined}
      onClick={() => onOpen(lead.id)}
      style={{ height: LIST_ROW_HEIGHT }}
      className={cn(
        "flex w-full items-center gap-3 rounded-control px-3 text-left outline-none transition-colors duration-micro",
        "hover:bg-hover focus-visible:bg-hover focus-visible:shadow-[inset_0_0_0_2px_var(--ring)]",
        selected && "bg-accent-subtle hover:bg-accent-subtle",
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body font-medium text-fg">{lead.name}</span>
        <span className="truncate text-caption text-fg-3">
          <span className="font-mono tabular">{lead.distanceKm.toFixed(1)}</span> km
          {address ? `, ${address}` : ""}
        </span>
      </span>
      <Badge variant="band" band={lead.score.band} />
    </button>
  );
}

function LeadList({ leads, selectedId, viewKey, onOpen }: LeadsMapProps) {
  const ref = useRowKeys({ leads, selectedId, rowHeight: LIST_ROW_HEIGHT, viewKey, onFollow: onOpen });
  return (
    <div ref={ref} className="h-full w-72 shrink-0 xl:w-80">
      <Virtuoso
        aria-label="Leads on the map"
        className="h-full"
        data={leads}
        fixedItemHeight={LIST_ROW_HEIGHT}
        computeItemKey={(_, lead) => lead.id}
        itemContent={(_, lead) => <LeadListRow lead={lead} selected={lead.id === selectedId} onOpen={onOpen} />}
      />
    </div>
  );
}

export interface LeadsMapProps {
  leads: readonly LeadView[];
  /** The team's office, drawn as the centre pin. */
  office: OfficeView;
  selectedId: string | null;
  onOpen: (id: string) => void;
  /** Names the current filters and sort, see `useRowKeys`. */
  viewKey: string;
}

/** The filtered leads on the map, coloured by band, with the same list beside it when there is room. */
export function LeadsMap(props: LeadsMapProps) {
  const { leads, office, selectedId, onOpen } = props;
  const [measureRef, width] = useElementWidth();
  const mapLeads = React.useMemo(() => leads.map(toMapLead), [leads]);
  return (
    <div ref={measureRef} className="flex min-h-0 flex-1 gap-3 md:pr-6 md:pb-6 md:pl-3">
      {width !== null && width >= LIST_FROM_PX ? <LeadList {...props} /> : null}
      <LeadMap
        office={office}
        leads={mapLeads}
        selectedLeadId={selectedId}
        onSelectLead={onOpen}
        className="h-full min-w-0 flex-1 overflow-hidden md:rounded-card"
      />
    </div>
  );
}
