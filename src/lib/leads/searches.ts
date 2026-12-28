import { CATEGORIES, GENERIC_SEARCHES, customLineForSearch, findCategory, type CategoryDef } from "./catalog";

/** One Google text search. `category` is the product line it is evidence for. */
export type LeadSearch = {
  label: string;
  query: string;
  category: string | null;
};

/** Every catalog search the app knows, whichever team runs it. A team runs only the ones it chose. */
export const LEAD_SEARCHES: readonly LeadSearch[] = [
  ...GENERIC_SEARCHES.map((search) => ({ ...search, category: null })),
  ...CATEGORIES.flatMap((category) =>
    category.targets.map((target) => ({ label: target.label, query: target.query, category: category.id })),
  ),
];

const SEARCH_BY_LABEL: ReadonlyMap<string, LeadSearch> = new Map(LEAD_SEARCHES.map((search) => [search.label, search]));

/** Pantry is tracked for older leads but is not a product line a team sells. */
const OUT_OF_SCOPE_CATEGORIES: ReadonlySet<string> = new Set(["PANTRY"]);

const CATEGORY_ORDER: readonly string[] = CATEGORIES.map((category) => category.id);

/** @returns The search for a label: a catalog search, or one for a product line the admin typed */
export function findSearch(label: string): LeadSearch | undefined {
  const known = SEARCH_BY_LABEL.get(label);
  if (known) return known;
  const line = customLineForSearch(label);
  const target = line?.targets.find((each) => each.label === label);
  return line && target ? { label, query: target.query, category: line.id } : undefined;
}

/** True for a category a team sells, which is every one except the old pantry tag. */
export function isInScopeCategory(category: string | null): boolean {
  return category !== null && !OUT_OF_SCOPE_CATEGORIES.has(category);
}

/** Catalog lines first in catalog order, then lines the admin typed in name order. */
function inLineOrder(ids: ReadonlySet<string>): string[] {
  const known = CATEGORY_ORDER.filter((id) => ids.has(id));
  const typed = [...ids].filter((id) => !CATEGORY_ORDER.includes(id)).sort();
  return [...known, ...typed];
}

/**
 * Product lines a business matched, worked out from which searches found it.
 *
 * @param foundBy - Labels of the searches that returned the business
 * @param only - When given, searches outside it are ignored, so a team sees only its own lines
 * @returns The matched categories, catalog lines first, without repeats
 */
export function categoriesFor(foundBy: readonly string[], only?: readonly string[]): string[] {
  const counted = only ? foundBy.filter((label) => only.includes(label)) : foundBy;
  const matched = new Set(counted.map((label) => findSearch(label)?.category).filter((id): id is string => Boolean(id)));
  return inLineOrder(matched);
}

/** True when a business matched at least one product line the team sells. */
export function sellsInScopeProducts(foundBy: readonly string[]): boolean {
  return categoriesFor(foundBy).some(isInScopeCategory);
}

/** What a place says about itself, as far as telling its trade goes. */
export type PlaceTrade = { name: string; primaryType: string | null; types: readonly string[] };

// Places Google files under these never buy stock for resale, whatever a text search matched them on.
const NON_TRADE_TYPES: ReadonlySet<string> = new Set([
  "restaurant",
  "cafe",
  "bar",
  "meal_takeaway",
  "lodging",
  "hotel",
  "school",
  "primary_school",
  "secondary_school",
  "university",
  "bank",
  "atm",
  "place_of_worship",
  "hindu_temple",
  "buddhist_temple",
  "church",
  "mosque",
  "tourist_attraction",
  "park",
  "gym",
  "government_office",
  "local_government_office",
  "travel_agency",
  "real_estate_agency",
  "lawyer",
  "insurance_agency",
  "police",
  "post_office",
  "museum",
  "night_club",
  "movie_theater",
]);

/** Which lines claim each Google place type, so a pharmacy found by a shoe search is recognised. */
const LINES_BY_TYPE: ReadonlyMap<string, ReadonlySet<string>> = (() => {
  const owners = new Map<string, Set<string>>();
  for (const line of CATEGORIES) {
    if (!line.selectable) continue;
    for (const type of line.googleTypes) owners.set(type, (owners.get(type) ?? new Set()).add(line.id));
  }
  return owners;
})();

/**
 * Google's text search ranks loosely: "shoe store" can return a pharmacy next door. A place fits a line
 * when its types or name point to the line, or when nothing about it points to another trade.
 *
 * @returns False when Google files the place under another line or a business that never buys stock
 */
export function placeFitsLine(place: PlaceTrade, line: CategoryDef): boolean {
  if (line.googleTypes.some((type) => place.types.includes(type))) return true;
  if (line.keywords?.test(place.name)) return true;
  const primary = place.primaryType;
  if (!primary) return true;
  if (NON_TRADE_TYPES.has(primary)) return false;
  const owners = LINES_BY_TYPE.get(primary);
  return owners === undefined || owners.has(line.id);
}

/**
 * The product lines of a team that a place really deals in: lines of the team's searches that found it
 * and that it fits. A place found only by the old general wholesale searches is read by its name instead.
 *
 * @param place - The place's name and Google types
 * @param foundBy - Labels of the searches that returned it, from any team
 * @param teamLabels - The searches this team runs
 * @returns The team's lines the place sells, catalog lines first. Empty when it sells none of them.
 */
export function teamLinesFor(place: PlaceTrade, foundBy: readonly string[], teamLabels: readonly string[]): string[] {
  const ours = foundBy.filter((label) => teamLabels.includes(label));
  const lines = new Set<string>();
  const teamLines = new Set(categoriesFor(teamLabels));
  for (const label of ours) {
    const lineId = findSearch(label)?.category;
    if (lineId) {
      const line = findCategory(lineId);
      if (line && placeFitsLine(place, line)) lines.add(lineId);
      continue;
    }
    // A general search ("wholesale store") says nothing about what is sold, so the name decides.
    for (const teamLine of teamLines) {
      if (findCategory(teamLine)?.keywords?.test(place.name)) lines.add(teamLine);
    }
  }
  return inLineOrder(lines);
}

/** @returns True when the team runs only product-line searches, so a lead must sell one of its lines */
export function needsLineMatch(teamLabels: readonly string[]): boolean {
  return teamLabels.every((label) => findSearch(label)?.category != null);
}
