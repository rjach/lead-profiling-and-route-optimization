import type { Prisma, PrismaClient } from "@prisma/client";

import { distanceKm } from "@/lib/geo";

import { isGooglePlace, PlacesApiError, type GooglePlace, type PlacesClient } from "./google-places";
import { isLeadCandidate, placeLocation, toLeadData } from "./lead-mapper";
import { withLeadSearchLock } from "./search-lock";
import { completeTask, nextPendingTask, seedRootTasks, type SearchArea } from "./search-tasks";
import { categoriesFor, findSearch, sellsInScopeProducts } from "./searches";

export const MAX_LEADS_PER_REQUEST = 200;
/** Each Google call costs money, so one request stops after this many. */
export const MAX_API_CALLS_PER_REQUEST = 25;

export type StopReason =
  | "target_reached"
  | "no_more_results"
  | "call_budget_reached"
  | "search_failed";

export type FindMoreLeadsResult = {
  requested: number;
  added: number;
  totalLeads: number;
  /** Google calls made by this request. Zero when stored places were enough. */
  apiCalls: number;
  stoppedBecause: StopReason;
  /** Set when stoppedBecause is "search_failed". */
  error?: string;
};

export type LeadSearchDeps = {
  db: PrismaClient;
  places: PlacesClient;
  area: SearchArea;
  /** The team the leads are added for. Places and searches are shared; leads are not. */
  workspaceId: string;
};

/** A scraped place that qualifies as a lead but has not been added yet. */
type Candidate = { place: GooglePlace; foundBy: string[] };

type SearchState = {
  leadPlaceIds: Set<string>;
  reserve: Map<string, Candidate>;
};

/**
 * Add up to `count` new leads.
 *
 * Places Google already returned are used first, because they are free. Only
 * when those run out does it run the next unfinished searches. A business is
 * never added twice: leads are keyed by Google place ID, and a search that has
 * run is never run again. Leads are kept per team; places and searches are shared, so a place one
 * team paid for is free for the next.
 *
 * @param count - How many leads to add, from 1 to MAX_LEADS_PER_REQUEST
 * @returns What was added and why the search stopped
 * @throws LeadSearchBusyError when another search is already running
 */
export async function findMoreLeads(count: number, deps: LeadSearchDeps): Promise<FindMoreLeadsResult> {
  const { db, places, area, workspaceId } = deps;
  return withLeadSearchLock(db, async () => {
    await seedRootTasks(db, area);
    const state = await loadSearchState(db, area, workspaceId);
    let added = 0;
    let apiCalls = 0;
    const finish = (stoppedBecause: StopReason, error?: string): FindMoreLeadsResult => ({
      requested: count,
      added,
      totalLeads: state.leadPlaceIds.size,
      apiCalls,
      stoppedBecause,
      ...(error ? { error } : {}),
    });

    for (;;) {
      added += await addBestCandidates(db, state, count - added, area, workspaceId);
      if (added >= count) return finish("target_reached");
      if (apiCalls >= MAX_API_CALLS_PER_REQUEST) return finish("call_budget_reached");

      const task = await nextPendingTask(db, area);
      if (!task) return finish("no_more_results");

      let found: GooglePlace[];
      try {
        found = await places.searchText(queryFor(task.searchLabel), task.cell);
      } catch (error) {
        if (error instanceof PlacesApiError) return finish("search_failed", error.message);
        throw error;
      }
      apiCalls += 1;
      await recordSearchResults(db, state, found, task.searchLabel, area);
      await completeTask(db, task, found.length, area);
    }
  });
}

/**
 * Add leads from places already stored, without calling Google.
 *
 * @param limit - The most leads to add
 * @returns How many leads were added
 */
export async function addLeadsFromScrapedPlaces(
  db: PrismaClient,
  area: SearchArea,
  limit: number,
  workspaceId: string,
): Promise<number> {
  return withLeadSearchLock(db, async () => {
    const state = await loadSearchState(db, area, workspaceId);
    return addBestCandidates(db, state, limit, area, workspaceId);
  });
}

/**
 * Count the stored places that qualify as leads but have not been added yet.
 * These can be added without calling Google. Reads only.
 *
 * @returns How many leads `findMoreLeads` could add for free
 */
export async function countReadyCandidates(db: PrismaClient, area: SearchArea, workspaceId: string): Promise<number> {
  const state = await loadSearchState(db, area, workspaceId);
  return state.reserve.size;
}

function queryFor(searchLabel: string): string {
  const search = findSearch(searchLabel);
  if (!search) {
    throw new Error(`Search task uses the label "${searchLabel}", which is no longer in LEAD_SEARCHES.`);
  }
  return search.query;
}

async function loadSearchState(db: PrismaClient, area: SearchArea, workspaceId: string): Promise<SearchState> {
  const [leads, scrapedPlaces] = await Promise.all([
    db.lead.findMany({ where: { workspaceId }, select: { googlePlaceId: true } }),
    db.scrapedPlace.findMany({ select: { googlePlaceId: true, foundBy: true, raw: true } }),
  ]);
  const state: SearchState = {
    leadPlaceIds: new Set(leads.map((lead) => lead.googlePlaceId)),
    reserve: new Map(),
  };
  for (const scraped of scrapedPlaces) {
    if (isGooglePlace(scraped.raw)) {
      offerToReserve(state, { place: scraped.raw, foundBy: scraped.foundBy }, area);
    }
  }
  return state;
}

function offerToReserve(state: SearchState, candidate: Candidate, area: SearchArea): void {
  const isNewLeadCandidate =
    !state.leadPlaceIds.has(candidate.place.id) &&
    isLeadCandidate(candidate.place, area.office, area.radiusKm);
  if (isNewLeadCandidate) state.reserve.set(candidate.place.id, candidate);
}

/** Businesses that sell what the team sells come first, then the nearest ones. */
function bestFirst(area: SearchArea): (a: Candidate, b: Candidate) => number {
  const rank = (candidate: Candidate) => ({
    outOfScope: sellsInScopeProducts(candidate.foundBy) ? 0 : 1,
    distance: distanceKm(area.office, placeLocation(candidate.place)),
  });
  return (a, b) => {
    const [rankA, rankB] = [rank(a), rank(b)];
    return (
      rankA.outOfScope - rankB.outOfScope ||
      rankA.distance - rankB.distance ||
      a.place.id.localeCompare(b.place.id)
    );
  };
}

async function addBestCandidates(
  db: PrismaClient,
  state: SearchState,
  limit: number,
  area: SearchArea,
  workspaceId: string,
): Promise<number> {
  if (limit <= 0) return 0;
  const best = [...state.reserve.values()].sort(bestFirst(area)).slice(0, limit);
  if (best.length === 0) return 0;
  await db.lead.createMany({
    data: best.map((candidate) => toLeadData(candidate.place, candidate.foundBy, workspaceId)),
  });
  for (const { place } of best) {
    state.reserve.delete(place.id);
    state.leadPlaceIds.add(place.id);
  }
  return best.length;
}

function uniqueById(places: GooglePlace[]): GooglePlace[] {
  return [...new Map(places.map((place) => [place.id, place])).values()];
}

/**
 * Store what a search returned. New places join the reserve. A place seen
 * before gains the search label, which can add a product category to it.
 */
async function recordSearchResults(
  db: PrismaClient,
  state: SearchState,
  found: GooglePlace[],
  searchLabel: string,
  area: SearchArea,
): Promise<void> {
  const places = uniqueById(found);
  if (places.length === 0) return;
  const known = await db.scrapedPlace.findMany({
    where: { googlePlaceId: { in: places.map((place) => place.id) } },
    select: { googlePlaceId: true, foundBy: true },
  });
  const knownFoundBy = new Map(known.map((scraped) => [scraped.googlePlaceId, scraped.foundBy]));

  const fresh = places.filter((place) => !knownFoundBy.has(place.id));
  if (fresh.length > 0) {
    await db.scrapedPlace.createMany({
      data: fresh.map((place) => ({
        googlePlaceId: place.id,
        foundBy: [searchLabel],
        raw: place as unknown as Prisma.InputJsonObject,
      })),
    });
    for (const place of fresh) offerToReserve(state, { place, foundBy: [searchLabel] }, area);
  }

  for (const place of places) {
    const foundBy = knownFoundBy.get(place.id);
    if (!foundBy || foundBy.includes(searchLabel)) continue;
    await addSearchLabel(db, state, place.id, [...foundBy, searchLabel]);
  }
}

async function addSearchLabel(
  db: PrismaClient,
  state: SearchState,
  googlePlaceId: string,
  foundBy: string[],
): Promise<void> {
  await db.scrapedPlace.update({ where: { googlePlaceId }, data: { foundBy } });
  // Every team that has this place as a lead gets the new category, not only the one searching.
  await db.lead.updateMany({ where: { googlePlaceId }, data: { categories: categoriesFor(foundBy) } });
  if (state.leadPlaceIds.has(googlePlaceId)) return;
  const candidate = state.reserve.get(googlePlaceId);
  if (candidate) candidate.foundBy = foundBy;
}
