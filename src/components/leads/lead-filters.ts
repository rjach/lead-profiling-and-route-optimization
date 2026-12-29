import type { DataTableSort } from "@/components/ui/data-table";
import type { LeadBand } from "@/components/ui/badge";
import { CATEGORIES as CATALOG, categoryLabel, isCustomLine } from "@/lib/leads/catalog";
import type { LeadView, ProductCategory } from "@/server/types";
import { isOpenNow, type OfficeClock } from "./lead-hours";

export const BANDS: readonly LeadBand[] = ["HIGH", "MEDIUM", "LOW"];
export const BAND_LABELS: Record<LeadBand, string> = { HIGH: "High", MEDIUM: "Medium", LOW: "Low" };

/** Every product line a lead can carry, for reading the address. The toolbar shows only the ones in use. */
export const CATEGORIES: readonly ProductCategory[] = CATALOG.map((category) => category.id);
export { categoryLabel };

/** @returns The product lines the leads carry, catalog lines first then typed ones, for the "Sells" filter */
export function categoriesInUse(leads: readonly LeadView[]): ProductCategory[] {
  const present = new Set(leads.flatMap((lead) => lead.categories));
  const typed = [...present].filter(isCustomLine).sort();
  return [...CATEGORIES.filter((category) => present.has(category)), ...typed];
}

/** Catalog lines and lines an admin typed can both sit in the URL. */
function readCategories(raw: string | null): ProductCategory[] {
  const picked = raw?.split(",") ?? [];
  return [...CATEGORIES.filter((category) => picked.includes(category)), ...picked.filter(isCustomLine)];
}

export const HOURS_FILTERS = ["any", "open", "listed"] as const;
export type HoursFilter = (typeof HOURS_FILTERS)[number];

/** Kilometres from the office. Null means any distance. */
export const DISTANCE_LIMITS_KM = [1, 2, 3] as const;

export type LeadsView = "table" | "map";

export interface LeadFilters {
  query: string;
  bands: LeadBand[];
  categories: ProductCategory[];
  hasPhone: boolean;
  hours: HoursFilter;
  withinKm: number | null;
}

export const NO_FILTERS: LeadFilters = {
  query: "",
  bands: [],
  categories: [],
  hasPhone: false,
  hours: "any",
  withinKm: null,
};

/** Names of everything this screen keeps in the URL. */
export const PARAM = {
  query: "q",
  bands: "band",
  categories: "category",
  phone: "phone",
  hours: "hours",
  withinKm: "km",
  sort: "sort",
  view: "view",
  lead: "lead",
  find: "find",
  page: "page",
  rows: "rows",
} as const;

/** Rows per page the leads table offers. */
export const PAGE_SIZES = [25, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 50;

/** @returns The page in the URL, 1-based. Anything else is page 1. */
export function readPage(params: { get(name: string): string | null }): number {
  const page = Number(params.get(PARAM.page));
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

/** @returns Rows per page from the URL, when it is one of the offered sizes */
export function readPageSize(params: { get(name: string): string | null }): number {
  const size = Number(params.get(PARAM.rows));
  return (PAGE_SIZES as readonly number[]).includes(size) ? size : DEFAULT_PAGE_SIZE;
}

export type ParamPatch = Partial<Record<(typeof PARAM)[keyof typeof PARAM], string | null>>;

const ON = "1";
export const DEFAULT_SORT: DataTableSort = { columnId: "band", direction: "desc" };

interface ReadableParams {
  get(name: string): string | null;
}

function readList<Value extends string>(raw: string | null, allowed: readonly Value[]): Value[] {
  const picked = new Set(raw?.split(",") ?? []);
  return allowed.filter((value) => picked.has(value));
}

/** Reads the filters from the URL. Anything unknown is ignored, so an old link still opens. */
export function readFilters(params: ReadableParams): LeadFilters {
  const km = Number(params.get(PARAM.withinKm));
  return {
    query: params.get(PARAM.query) ?? "",
    bands: readList(params.get(PARAM.bands), BANDS),
    categories: readCategories(params.get(PARAM.categories)),
    hasPhone: params.get(PARAM.phone) === ON,
    hours: HOURS_FILTERS.find((value) => value === params.get(PARAM.hours)) ?? "any",
    withinKm: DISTANCE_LIMITS_KM.find((limit) => limit === km) ?? null,
  };
}

/** @returns The URL changes that put `patch` in place. Empty values leave the URL. */
export function toParamPatch(patch: Partial<LeadFilters>): ParamPatch {
  const params: ParamPatch = {};
  if (patch.query !== undefined) params[PARAM.query] = patch.query.trim() || null;
  if (patch.bands) params[PARAM.bands] = patch.bands.join(",") || null;
  if (patch.categories) params[PARAM.categories] = patch.categories.join(",") || null;
  if (patch.hasPhone !== undefined) params[PARAM.phone] = patch.hasPhone ? ON : null;
  if (patch.hours) params[PARAM.hours] = patch.hours === "any" ? null : patch.hours;
  if (patch.withinKm !== undefined) params[PARAM.withinKm] = patch.withinKm?.toString() ?? null;
  return params;
}

export function readSort(params: ReadableParams): DataTableSort {
  const [columnId, direction] = params.get(PARAM.sort)?.split(".") ?? [];
  if (!columnId || !(columnId in COMPARE)) return DEFAULT_SORT;
  return { columnId, direction: direction === "desc" ? "desc" : "asc" };
}

export function toSortParam(sort: DataTableSort): string | null {
  const isDefault = sort.columnId === DEFAULT_SORT.columnId && sort.direction === DEFAULT_SORT.direction;
  return isDefault ? null : `${sort.columnId}.${sort.direction}`;
}

function matchesQuery(lead: LeadView, words: string[]): boolean {
  const text = `${lead.name} ${lead.address ?? ""}`.toLocaleLowerCase();
  return words.every((word) => text.includes(word));
}

/** @returns The leads that pass every filter, in the order given */
export function filterLeads(leads: readonly LeadView[], filters: LeadFilters, clock: OfficeClock): LeadView[] {
  const words = filters.query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return leads.filter(
    (lead) =>
      (words.length === 0 || matchesQuery(lead, words)) &&
      (filters.bands.length === 0 || filters.bands.includes(lead.score.band)) &&
      (filters.categories.length === 0 || filters.categories.some((each) => lead.categories.includes(each))) &&
      (!filters.hasPhone || lead.phone !== null) &&
      (filters.hours !== "listed" || lead.openingHours !== null) &&
      (filters.hours !== "open" || isOpenNow(lead, clock)) &&
      (filters.withinKm === null || lead.distanceKm <= filters.withinKm),
  );
}

type Compare = (a: LeadView, b: LeadView) => number;

const COMPARE: Record<string, Compare> = {
  name: (a, b) => a.name.localeCompare(b.name),
  band: (a, b) => a.score.points - b.score.points,
  distance: (a, b) => a.distanceKm - b.distanceKm,
  rating: (a, b) => (a.rating ?? 0) - (b.rating ?? 0) || a.reviewCount - b.reviewCount,
  added: (a, b) => a.createdAt.localeCompare(b.createdAt),
};

/** Columns where the interesting end is the top, so the first click sorts them high to low. */
const HIGH_FIRST = new Set(["band", "rating"]);

/** @returns The sort to use after a header click */
export function resolveSort(current: DataTableSort, next: DataTableSort): DataTableSort {
  const isNewColumn = current.columnId !== next.columnId;
  return isNewColumn && HIGH_FIRST.has(next.columnId) ? { ...next, direction: "desc" } : next;
}

/** @returns A sorted copy. Ties go to the nearer lead, then by name, so rows never shuffle. */
export function sortLeads(leads: readonly LeadView[], sort: DataTableSort): LeadView[] {
  const compare = COMPARE[sort.columnId] ?? COMPARE.band;
  const sign = sort.direction === "desc" ? -1 : 1;
  return [...leads].sort(
    (a, b) => sign * compare(a, b) || a.distanceKm - b.distanceKm || a.name.localeCompare(b.name),
  );
}

/** Google puts a map code first and the province and country last. Neither helps tell two streets apart. */
const MAP_CODE = /^[A-Z0-9]{4,}\+[A-Z0-9]{2,}\s*/i;
const ADDRESS_NOISE = [/^(Bagmati|Central) (Province|Development Region)\b/i, /^Nepal$/i];

/** @returns The address without what every lead shares, for list rows. The panel shows it in full. */
export function shortenAddress(address: string | null): string | null {
  if (!address) return null;
  const parts = address.split(",").map((part) => part.trim().replace(MAP_CODE, ""));
  const useful = parts.filter((part) => part && !ADDRESS_NOISE.some((noise) => noise.test(part)));
  return useful.length > 0 ? useful.join(", ").replace(/ \d{5}\b/g, "") : address;
}

export interface ActiveFilter {
  id: string;
  label: string;
  /** The filter values that take this one away. */
  without: Partial<LeadFilters>;
}

/** @returns One entry per filter in use, for the removable chips */
export function listActiveFilters(filters: LeadFilters): ActiveFilter[] {
  const active: ActiveFilter[] = [];
  if (filters.query) active.push({ id: "query", label: `“${filters.query}”`, without: { query: "" } });
  for (const band of filters.bands) {
    active.push({
      id: `band-${band}`,
      label: `${BAND_LABELS[band]} priority`,
      without: { bands: filters.bands.filter((each) => each !== band) },
    });
  }
  for (const category of filters.categories) {
    active.push({
      id: `category-${category}`,
      label: categoryLabel(category),
      without: { categories: filters.categories.filter((each) => each !== category) },
    });
  }
  if (filters.hours === "open") active.push({ id: "hours", label: "Open now", without: { hours: "any" } });
  if (filters.hours === "listed") active.push({ id: "hours", label: "Hours listed", without: { hours: "any" } });
  if (filters.withinKm !== null) {
    active.push({ id: "distance", label: `Within ${filters.withinKm} km`, without: { withinKm: null } });
  }
  if (filters.hasPhone) active.push({ id: "phone", label: "Has phone", without: { hasPhone: false } });
  return active;
}

/** @returns `values` with `value` added or taken out */
export function toggleValue<Value>(values: readonly Value[], value: Value): Value[] {
  return values.includes(value) ? values.filter((each) => each !== value) : [...values, value];
}
