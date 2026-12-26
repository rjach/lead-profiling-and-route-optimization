"use client";

import * as React from "react";
import { Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";
import { DataTable, type DataTableColumn, type DataTableSort } from "@/components/ui/data-table";
import type { LeadView } from "@/server/types";
import { CATEGORY_LABELS, shortenAddress } from "./lead-filters";
import { formatToday, type OfficeClock } from "./lead-hours";
import { useElementWidth } from "./use-element-width";
import { useRowKeys } from "./use-row-keys";

const ROW_HEIGHT = 56;
/** Under this the table shows the lead, its band and the distance only. */
const COMPACT_BELOW_PX = 520;
const EMPTY_IDS: ReadonlySet<string> = new Set();

/** A column and the narrowest table it is worth showing in. The panel narrows the table, not the window. */
type LeadColumn = DataTableColumn<LeadView> & { minTableWidth?: number };

function PhoneLink({ phone }: { phone: string | null }) {
  if (!phone) return <span className="text-small text-fg-3">Not listed</span>;
  return (
    <a
      href={`tel:${phone.replace(/\s+/g, "")}`}
      onClick={(event) => event.stopPropagation()}
      className="focus-ring rounded-inner font-mono text-small tabular underline-offset-2 hover:text-fg hover:underline"
    >
      {phone}
    </a>
  );
}

function Rating({ lead }: { lead: LeadView }) {
  if (lead.rating === null) return <span className="font-sans text-small text-fg-3">No reviews</span>;
  return (
    <span className="inline-flex items-center gap-1 align-middle text-small">
      <Star className="size-3 fill-current text-fg-3" aria-hidden />
      {lead.rating.toFixed(1)}
      <span className="text-fg-3">({lead.reviewCount.toLocaleString("en")})</span>
    </span>
  );
}

function buildColumns(clock: OfficeClock, newIds: ReadonlySet<string>, isCompact: boolean): LeadColumn[] {
  return [
    {
      id: "name",
      header: "Lead",
      primary: true,
      sortable: true,
      cell: (lead) => (
        <span className="flex min-w-0 flex-col">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate">{lead.name}</span>
            {newIds.has(lead.id) ? <Badge variant="info">New</Badge> : null}
          </span>
          <span className="truncate text-caption font-normal text-fg-3">{shortenAddress(lead.address) ?? "Address not listed"}</span>
        </span>
      ),
    },
    {
      id: "band",
      header: "Priority",
      width: isCompact ? 100 : 124,
      sortable: true,
      cell: (lead) => (
        <span className="flex items-center gap-2">
          <Badge variant="band" band={lead.score.band} />
          {isCompact ? null : <span className="font-mono text-small tabular">{lead.score.points}</span>}
        </span>
      ),
    },
    {
      id: "categories",
      header: "Sells",
      width: 204,
      minBreakpoint: "xl",
      minTableWidth: 1120,
      cell: (lead) => (
        <span className="block truncate text-small">
          {lead.categories.map((category) => CATEGORY_LABELS[category]).join(", ") || "Not known"}
        </span>
      ),
    },
    {
      id: "distance",
      header: isCompact ? "Km" : "Distance (km)",
      width: isCompact ? 72 : 128,
      align: "right",
      sortable: true,
      cell: (lead) => <span className="text-small">{lead.distanceKm.toFixed(1)}</span>,
    },
    {
      id: "rating",
      header: "Rating",
      width: 124,
      align: "right",
      sortable: true,
      minBreakpoint: "lg",
      minTableWidth: 610,
      cell: (lead) => <Rating lead={lead} />,
    },
    {
      id: "hours",
      header: "Hours today",
      width: 156,
      minBreakpoint: "lg",
      minTableWidth: 740,
      cell: (lead) => {
        const isKnownOpen = Boolean(lead.openingHours?.[clock.weekday]);
        return (
          <span className={cn("text-small", isKnownOpen ? "tabular" : "text-fg-3")}>
            {formatToday(lead.openingHours, clock)}
          </span>
        );
      },
    },
    {
      id: "phone",
      header: "Phone",
      width: 156,
      minBreakpoint: "xl",
      minTableWidth: 920,
      cell: (lead) => <PhoneLink phone={lead.phone} />,
    },
  ];
}

/** Drops what does not fit. Before the first measurement the viewport breakpoints decide. */
function fitColumns(columns: LeadColumn[], width: number | null): LeadColumn[] {
  if (width === null) return columns;
  return columns
    .filter((column) => width >= (column.minTableWidth ?? 0))
    .map((column) => ({ ...column, minBreakpoint: undefined }));
}

const getLeadId = (lead: LeadView) => lead.id;
const ignoreFollow = () => {};

export interface LeadsTableProps {
  leads: readonly LeadView[];
  clock: OfficeClock;
  sort: DataTableSort;
  onSortChange?: (sort: DataTableSort) => void;
  selectedId?: string | null;
  /** Names the current filters and sort, see `useRowKeys`. */
  viewKey?: string;
  onOpen?: (id: string) => void;
  /** Leads added in this visit, marked "New". */
  newIds?: ReadonlySet<string>;
  empty?: React.ReactNode;
  loading?: boolean;
}

/** Every lead, virtualised. Up and Down move through the rows, Enter opens one. */
export function LeadsTable({
  leads,
  clock,
  sort,
  onSortChange,
  selectedId = null,
  viewKey = "",
  onOpen,
  newIds = EMPTY_IDS,
  empty,
  loading,
}: LeadsTableProps) {
  const [measureRef, width] = useElementWidth();
  const isCompact = width !== null && width < COMPACT_BELOW_PX;
  const columns = React.useMemo(
    () => fitColumns(buildColumns(clock, newIds, isCompact), width),
    [clock, newIds, isCompact, width],
  );
  const keysRef = useRowKeys({ leads, selectedId, rowHeight: ROW_HEIGHT, viewKey, onFollow: onOpen ?? ignoreFollow });
  const openRow = React.useCallback((lead: LeadView) => onOpen?.(lead.id), [onOpen]);

  return (
    <div ref={keysRef} className="flex min-h-0 flex-1 flex-col md:px-2">
      <div ref={measureRef} className="min-h-0 flex-1">
        <DataTable
          aria-label="Leads"
          className="h-full"
          data={leads}
          columns={columns}
          getRowKey={getLeadId}
          rowHeight={ROW_HEIGHT}
          sort={sort}
          onSortChange={onSortChange}
          selectedKey={selectedId}
          onRowClick={onOpen ? openRow : undefined}
          empty={empty}
          loading={loading}
        />
      </div>
    </div>
  );
}
