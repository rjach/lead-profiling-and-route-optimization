"use client";

import * as React from "react";
import NumberFlow from "@number-flow/react";
import { ListFilter, MapIcon, Search, Table2, X } from "lucide-react";
import type { LeadBand } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Drawer, DrawerClose, DrawerContent, DrawerTrigger } from "@/components/ui/drawer";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Switch } from "@/components/ui/switch";
import { useBreakpoint } from "@/components/ui/use-media-query";
import {
  BANDS,
  BAND_LABELS,
  categoryLabel,
  DISTANCE_LIMITS_KM,
  NO_FILTERS,
  toggleValue,
  type ActiveFilter,
  type HoursFilter,
  type LeadFilters,
  type LeadsView,
} from "./lead-filters";
import { useElementWidth } from "./use-element-width";

const QUERY_DELAY_MS = 150;
const ANY_DISTANCE = "any";
/** From this width the priorities stand in the toolbar; under it they move into the filter menu. */
const INLINE_BANDS_FROM_PX = 768;

const VIEW_OPTIONS = [
  { value: "table", label: "Table", icon: <Table2 aria-hidden /> },
  { value: "map", label: "Map", icon: <MapIcon aria-hidden /> },
] as const;

const HOURS_OPTIONS: { value: HoursFilter; label: string }[] = [
  { value: "any", label: "Any" },
  { value: "open", label: "Open now" },
  { value: "listed", label: "Listed" },
];

const DISTANCE_OPTIONS = [
  { value: ANY_DISTANCE, label: "Any" },
  ...DISTANCE_LIMITS_KM.map((km) => ({ value: String(km), label: `${km} km` })),
];

interface FilterProps {
  filters: LeadFilters;
  onFiltersChange: (patch: Partial<LeadFilters>) => void;
}

/** Product lines worth filtering by: with fewer than two, every lead would pass or fail together. */
const MIN_CATEGORIES_TO_FILTER = 2;

/** Search box with its own draft, so typing never waits for the URL. */
function SearchBox({ query, onQueryChange }: { query: string; onQueryChange: (query: string) => void }) {
  const [draft, setDraft] = React.useState(query);
  const [lastQuery, setLastQuery] = React.useState(query);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  // The query can also change from outside: a removed chip, "Clear filters", the Back button.
  if (query !== lastQuery) {
    setLastQuery(query);
    if (query !== draft.trim()) setDraft(query);
  }

  React.useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const change = (next: string) => {
    setDraft(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => onQueryChange(next), QUERY_DELAY_MS);
  };

  return (
    <Field label="Search leads by name or address" hideLabel>
      <Input
        type="search"
        name="q"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        placeholder="Search, e.g. Teku"
        leading={<Search aria-hidden />}
        value={draft}
        onChange={(event) => change(event.target.value)}
      />
    </Field>
  );
}

function ToggleChip({ pressed, className, ...props }: React.ComponentProps<"button"> & { pressed: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        "focus-ring inline-flex h-8 items-center gap-1.5 rounded-control px-2.5 text-small font-medium whitespace-nowrap max-md:h-11 max-md:px-3.5",
        "transition-[background-color,color,transform] duration-quick ease-out active:scale-[0.97]",
        pressed ? "bg-accent-subtle text-accent-text" : "bg-fill text-fg-2 hover:bg-fill-2 hover:text-fg",
        className,
      )}
      {...props}
    />
  );
}

function BandToggles({
  filters,
  onFiltersChange,
  counts,
}: FilterProps & { counts: Record<LeadBand, number> }) {
  return (
    <div role="group" aria-label="Priority" className="flex flex-wrap gap-1.5">
      {BANDS.map((band) => (
        <ToggleChip
          key={band}
          pressed={filters.bands.includes(band)}
          onClick={() => onFiltersChange({ bands: toggleValue(filters.bands, band) })}
        >
          {BAND_LABELS[band]}
          <span className="font-mono text-caption font-normal tabular opacity-80">{counts[band]}</span>
        </ToggleChip>
      ))}
    </div>
  );
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-small font-medium text-fg">{label}</span>
      {children}
    </div>
  );
}

interface FilterOptionsProps extends FilterProps {
  /** The product lines the leads carry. The "Sells" filter is left out when there is only one. */
  categories: readonly string[];
  counts: Record<LeadBand, number>;
  /** False while the priorities already stand in the toolbar. */
  showBands: boolean;
}

function FilterOptions({ filters, onFiltersChange, categories, counts, showBands }: FilterOptionsProps) {
  return (
    <div className="flex flex-col gap-5">
      {showBands ? (
        <FilterGroup label="Priority">
          <BandToggles filters={filters} onFiltersChange={onFiltersChange} counts={counts} />
        </FilterGroup>
      ) : null}
      {categories.length >= MIN_CATEGORIES_TO_FILTER ? (
        <FilterGroup label="Sells">
          <div role="group" aria-label="Sells" className="flex flex-wrap gap-1.5">
            {categories.map((category) => (
              <ToggleChip
                key={category}
                pressed={filters.categories.includes(category)}
                onClick={() => onFiltersChange({ categories: toggleValue(filters.categories, category) })}
              >
                {categoryLabel(category)}
              </ToggleChip>
            ))}
          </div>
        </FilterGroup>
      ) : null}
      <FilterGroup label="Opening hours">
        <SegmentedControl
          aria-label="Opening hours"
          fullWidth
          options={HOURS_OPTIONS}
          value={filters.hours}
          onValueChange={(hours) => onFiltersChange({ hours })}
        />
      </FilterGroup>
      <FilterGroup label="Distance from the office">
        <SegmentedControl
          aria-label="Distance from the office"
          fullWidth
          options={DISTANCE_OPTIONS}
          value={filters.withinKm?.toString() ?? ANY_DISTANCE}
          onValueChange={(value) => onFiltersChange({ withinKm: value === ANY_DISTANCE ? null : Number(value) })}
        />
      </FilterGroup>
      <Switch
        align="end"
        label="Has a phone number"
        checked={filters.hasPhone}
        onCheckedChange={(hasPhone) => onFiltersChange({ hasPhone })}
      />
    </div>
  );
}

/** The rest of the filters: a popover beside its button, or a bottom sheet on phones. */
function FilterMenu(props: FilterOptionsProps & { activeCount: number; resultCount: number }) {
  const { activeCount, resultCount, ...options } = props;
  const isWide = useBreakpoint("md");
  const trigger = (
    <Button leadingIcon={<ListFilter aria-hidden />} className="max-md:h-11">
      <span className="max-[359px]:sr-only">Filters</span>
      {activeCount > 0 ? (
        <span className="flex h-4.5 min-w-4.5 items-center justify-center rounded-inner bg-accent-subtle px-1 font-mono text-caption text-accent-text tabular">
          {activeCount}
        </span>
      ) : null}
    </Button>
  );
  if (isWide) {
    return (
      <Popover>
        <PopoverTrigger render={trigger} />
        <PopoverContent align="end" aria-label="Filters" className="w-80">
          <FilterOptions {...options} />
        </PopoverContent>
      </Popover>
    );
  }
  return (
    <Drawer>
      <DrawerTrigger render={trigger} />
      <DrawerContent
        title="Filters"
        footer={
          <DrawerClose render={<Button variant="primary" size="lg" className="h-11 w-full" />}>
            Show {resultCount} {resultCount === 1 ? "lead" : "leads"}
          </DrawerClose>
        }
      >
        <FilterOptions {...options} />
      </DrawerContent>
    </Drawer>
  );
}

function FilterChip({ filter, onRemove }: { filter: ActiveFilter; onRemove: () => void }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Remove filter: ${filter.label}`}
      className={cn(
        "group/chip touch-target focus-ring motion-move inline-flex h-6 max-w-52 shrink-0 items-center gap-1 rounded-inner bg-fill pr-1 pl-2 text-caption font-medium text-fg-2 max-md:h-8 max-md:pr-1.5 max-md:pl-2.5",
        "transition-[background-color,color,opacity,scale] duration-quick ease-out hover:bg-fill-2 hover:text-fg",
        "starting:scale-95 starting:opacity-0",
      )}
    >
      <span className="truncate">{filter.label}</span>
      <X className="size-3.5 shrink-0 text-fg-3 group-hover/chip:text-fg" aria-hidden />
    </button>
  );
}

export interface LeadToolbarProps extends FilterProps {
  view: LeadsView;
  onViewChange: (view: LeadsView) => void;
  /** Leads per band under the other filters. */
  bandCounts: Record<LeadBand, number>;
  /** The product lines the team's leads carry, for the "Sells" filter. */
  categories: readonly string[];
  activeFilters: readonly ActiveFilter[];
  resultCount: number;
  totalCount: number;
}

/** View switch, search and filters on one line, and what they currently show on the next. */
export function LeadToolbar({
  view,
  onViewChange,
  filters,
  onFiltersChange,
  bandCounts,
  categories,
  activeFilters,
  resultCount,
  totalCount,
}: LeadToolbarProps) {
  const changeQuery = React.useCallback((query: string) => onFiltersChange({ query }), [onFiltersChange]);
  const [measureRef, width] = useElementWidth();
  const isFiltered = activeFilters.length > 0;
  const hasInlineBands = width !== null && width >= INLINE_BANDS_FROM_PX;
  return (
    <div className="flex shrink-0 flex-col gap-2 px-4 pt-1 pb-2 md:px-6">
      <div ref={measureRef} className="flex flex-wrap items-center gap-2">
        <SegmentedControl
          aria-label="View"
          className="max-md:order-last max-md:w-full"
          options={VIEW_OPTIONS}
          value={view}
          onValueChange={onViewChange}
        />
        <div className="min-w-0 flex-1 md:max-w-80">
          <SearchBox query={filters.query} onQueryChange={changeQuery} />
        </div>
        {hasInlineBands ? (
          <BandToggles filters={filters} onFiltersChange={onFiltersChange} counts={bandCounts} />
        ) : null}
        <FilterMenu
          filters={filters}
          onFiltersChange={onFiltersChange}
          categories={categories}
          counts={bandCounts}
          showBands={!hasInlineBands}
          activeCount={activeFilters.filter((filter) => filter.id !== "query").length}
          resultCount={resultCount}
        />
      </div>
      <div className="flex min-h-7 items-center gap-2 max-md:flex-wrap">
        <p className="shrink-0 text-small text-fg-2">
          <span className="sr-only" role="status">
            {resultCount} of {totalCount} leads shown
          </span>
          <span aria-hidden>
            <NumberFlow value={resultCount} className="font-mono text-fg tabular" />
            {isFiltered ? ` of ${totalCount} leads` : " leads"}
          </span>
        </p>
        {isFiltered ? (
          <>
            <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto px-0.5 py-0.5 [scrollbar-width:none] max-md:order-last max-md:w-full md:flex-wrap">
              {activeFilters.map((filter) => (
                <FilterChip key={filter.id} filter={filter} onRemove={() => onFiltersChange(filter.without)} />
              ))}
            </div>
            <Button size="sm" variant="ghost" className="shrink-0 max-md:-mr-2 max-md:ml-auto" onClick={() => onFiltersChange(NO_FILTERS)}>
              <span>
                Clear<span className="max-md:sr-only"> filters</span>
              </span>
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );
}
