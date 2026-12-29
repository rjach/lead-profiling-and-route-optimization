"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { FilterX, MapIcon, Radar, Table2 } from "lucide-react";
import { COMMAND_IDS, useRegisterCommands, type Command } from "@/components/shell/commands";
import { RadiusSketch } from "@/components/shell/empty-visuals";
import { PageContent, PageHeader } from "@/components/shell/page-header";
import type { LeadBand } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination, slicePage } from "@/components/ui/pagination";
import type { LeadSearchStatus, LeadView, OfficeView } from "@/server/types";
import { FindMoreDialog } from "./find-more-dialog";
import { readDialogPreview } from "./find-more-previews";
import { LeadDetailPanel } from "./lead-detail";
import {
  categoriesInUse,
  filterLeads,
  listActiveFilters,
  DEFAULT_PAGE_SIZE,
  NO_FILTERS,
  PAGE_SIZES,
  PARAM,
  resolveSort,
  sortLeads,
  toParamPatch,
  toSortParam,
  type ActiveFilter,
  type LeadFilters,
} from "./lead-filters";
import type { OfficeClock } from "./lead-hours";
import { LeadToolbar } from "./lead-toolbar";
import { LeadsMap } from "./leads-map";
import { LeadsTable } from "./leads-table";
import { useLeadsUrl } from "./use-leads-url";
import { useOfficeClock } from "./use-office-clock";

const NEWEST_FIRST = "added.desc";
const CLEARED_FILTER_PARAMS = toParamPatch(NO_FILTERS);

export interface LeadsScreenProps {
  leads: LeadView[];
  /** The team's office. Null on a new team, which is asked to set it before searching. */
  office: OfficeView | null;
  /** Null when it could not be read. */
  searchStatus: LeadSearchStatus | null;
  maxPerRequest: number;
  /** ISO time on the server, so "open now" agrees between server and browser. */
  now: string;
}

function countByBand(leads: readonly LeadView[]): Record<LeadBand, number> {
  const counts: Record<LeadBand, number> = { HIGH: 0, MEDIUM: 0, LOW: 0 };
  for (const lead of leads) counts[lead.score.band] += 1;
  return counts;
}

function useVisibleLeads(leads: LeadView[], filters: LeadFilters, clock: OfficeClock) {
  return React.useMemo(() => {
    // Counts beside each priority ignore the priority filter itself, so they say what a click would show.
    const beforeBands = filterLeads(leads, { ...filters, bands: [] }, clock);
    const matching = filterLeads(beforeBands, { ...NO_FILTERS, bands: filters.bands }, clock);
    return { matching, bandCounts: countByBand(beforeBands) };
  }, [leads, filters, clock]);
}

/** Leads that arrived after the screen opened, marked "New" in the table. */
function useNewLeadIds(leads: readonly LeadView[]): ReadonlySet<string> {
  const [initialIds] = React.useState(() => new Set(leads.map((lead) => lead.id)));
  return React.useMemo(
    () => new Set(leads.filter((lead) => !initialIds.has(lead.id)).map((lead) => lead.id)),
    [leads, initialIds],
  );
}

function useLeadCommands(url: ReturnType<typeof useLeadsUrl>, isFiltered: boolean) {
  const { view, setParams, setFilters } = url;
  const commands = React.useMemo<Command[]>(() => {
    const isMap = view === "map";
    const list: Command[] = [
      {
        id: COMMAND_IDS.findLeads,
        label: "Find more leads",
        icon: Radar,
        keywords: ["search", "google", "add"],
        run: () => setParams({ [PARAM.find]: "1" }),
      },
      {
        id: "leads.switch-view",
        label: isMap ? "Show leads as a table" : "Show leads on the map",
        group: "Leads",
        icon: isMap ? Table2 : MapIcon,
        run: () => setParams({ [PARAM.view]: isMap ? null : "map" }),
      },
    ];
    if (isFiltered) {
      list.push({
        id: "leads.clear-filters",
        label: "Clear lead filters",
        group: "Leads",
        icon: FilterX,
        run: () => setFilters(NO_FILTERS),
      });
    }
    return list;
  }, [view, isFiltered, setParams, setFilters]);
  useRegisterCommands(commands);
}

function NoMatches({ filters, active, onClear }: { filters: LeadFilters; active: ActiveFilter[]; onClear: () => void }) {
  const others = active.filter((filter) => filter.id !== "query").map((filter) => filter.label);
  const isBoth = Boolean(filters.query) && others.length > 0;
  return (
    <EmptyState
      title={filters.query ? `No leads match “${filters.query}”` : "No leads match these filters"}
      description={
        <>
          {isBoth || !filters.query ? `Filtered by: ${others.join(", ")}. ` : null}
          {filters.query ? "Check the spelling, or search for a street or area instead." : "Remove one to see more."}
        </>
      }
      action={<Button onClick={onClear}>Clear filters</Button>}
      className="break-words"
    />
  );
}

/** A new team has no office yet, and leads are searched for around it. */
function SetOfficeFirst() {
  return (
    <EmptyState
      className="pt-10 md:pt-16"
      visual={<RadiusSketch />}
      title="Set your office to find leads"
      description="Rounds finds businesses within a few kilometres of your office and starts every route there. Add its pin once, then search."
      action={
        <Button variant="primary" nativeButton={false} render={<Link href="/settings?section=office" />}>
          Set your office
        </Button>
      }
    />
  );
}

/** The lead book: every business found near the office, as a table or a map, with one open beside it. */
export function LeadsScreen({ leads, office, searchStatus, maxPerRequest, now }: LeadsScreenProps) {
  const url = useLeadsUrl();
  const { filters, sort, view, leadId, page, pageSize, setParams, setFilters, openLead, closeLead } = url;
  const preview = readDialogPreview(useSearchParams().get(PARAM.find));
  const clock = useOfficeClock(now);
  const { matching, bandCounts } = useVisibleLeads(leads, filters, clock);
  const categories = React.useMemo(() => categoriesInUse(leads), [leads]);
  const sorted = React.useMemo(() => sortLeads(matching, sort), [matching, sort]);
  // Only the table is paged: the map shows every match, since a pin is cheap and the whole area matters.
  const slice = slicePage(sorted.length, page, pageSize);
  const pageLeads = React.useMemo(() => sorted.slice(slice.start, slice.end), [sorted, slice.start, slice.end]);
  const activeFilters = React.useMemo(() => listActiveFilters(filters), [filters]);
  const viewKey = React.useMemo(() => JSON.stringify([filters, sort]), [filters, sort]);
  // A new page starts at its top row, like new filters do; the map shows every page, so it keeps `viewKey`.
  const tableKey = `${viewKey}:${slice.page}:${pageSize}`;
  const newIds = useNewLeadIds(leads);
  const highCount = React.useMemo(() => countByBand(leads).HIGH, [leads]);
  const openedLead = React.useMemo(() => leads.find((lead) => lead.id === leadId) ?? null, [leads, leadId]);
  useLeadCommands(url, activeFilters.length > 0);

  const setFinding = (open: boolean) => setParams({ [PARAM.find]: open ? "1" : null });
  const clearFilters = () => setFilters(NO_FILTERS);
  const hasLeads = leads.length > 0 && office !== null;
  const noMatches = <NoMatches filters={filters} active={activeFilters} onClear={clearFilters} />;

  return (
    <>
      <PageHeader
        title="Leads"
        meta={
          hasLeads ? (
            <span className="max-sm:hidden">
              {leads.length} leads, {highCount} high priority
            </span>
          ) : null
        }
        actions={
          hasLeads ? (
            <Button variant="primary" className="max-md:h-10" onClick={() => setFinding(true)}>
              Find more leads
            </Button>
          ) : null
        }
      />
      {hasLeads ? (
        <PageContent flush>
          <LeadToolbar
            view={view}
            onViewChange={(next) => setParams({ [PARAM.view]: next === "map" ? "map" : null })}
            filters={filters}
            onFiltersChange={setFilters}
            bandCounts={bandCounts}
            categories={categories}
            activeFilters={activeFilters}
            resultCount={matching.length}
            totalCount={leads.length}
          />
          {view === "table" ? (
            <>
              <LeadsTable
                leads={pageLeads}
                clock={clock}
                sort={sort}
                onSortChange={(next) => setParams({ [PARAM.sort]: toSortParam(resolveSort(sort, next)), [PARAM.page]: null })}
                selectedId={openedLead?.id ?? null}
                viewKey={tableKey}
                onOpen={openLead}
                newIds={newIds}
                empty={noMatches}
              />
              {/* Fewer leads than the smallest page fit on one page, so the bar would only say so. */}
              {sorted.length > PAGE_SIZES[0] ? (
                <Pagination
                  className="shrink-0 px-4 py-2 md:px-6"
                  page={slice.page}
                  pageCount={slice.pageCount}
                  pageSize={pageSize}
                  pageSizes={PAGE_SIZES}
                  total={sorted.length}
                  noun="leads"
                  onPageChange={(next) => setParams({ [PARAM.page]: next === 1 ? null : String(next) })}
                  onPageSizeChange={(next) =>
                    setParams({ [PARAM.rows]: next === DEFAULT_PAGE_SIZE ? null : String(next), [PARAM.page]: null })
                  }
                />
              ) : null}
            </>
          ) : matching.length > 0 ? (
            <LeadsMap leads={sorted} office={office} selectedId={openedLead?.id ?? null} viewKey={viewKey} onOpen={openLead} />
          ) : (
            <div className="px-4 py-10 md:px-6">{noMatches}</div>
          )}
        </PageContent>
      ) : (
        <PageContent>
          {office ? (
            <EmptyState
              className="pt-10 md:pt-16"
              visual={<RadiusSketch />}
              title="No leads yet"
              description="Rounds searches the streets around your office for businesses that could buy from you, then ranks each one high, medium or low so the best visits get planned first."
              action={
                <Button variant="primary" onClick={() => setFinding(true)}>
                  Find leads nearby
                </Button>
              }
            />
          ) : (
            <SetOfficeFirst />
          )}
        </PageContent>
      )}
      <LeadDetailPanel lead={openedLead} office={office} clock={clock} onClose={closeLead} />
      <FindMoreDialog
        open={url.isFinding}
        onOpenChange={setFinding}
        status={searchStatus}
        maxPerRequest={maxPerRequest}
        onShowNew={() =>
          setParams({ ...CLEARED_FILTER_PARAMS, [PARAM.find]: null, [PARAM.view]: null, [PARAM.sort]: NEWEST_FIRST, [PARAM.page]: null })
        }
        preview={preview}
      />
    </>
  );
}
