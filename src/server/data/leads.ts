import { LEAD_SEARCH_RADIUS_KM, OFFICE } from "@/lib/config";
import { db } from "@/lib/db";
import {
  countReadyCandidates,
  findMoreLeads,
  MAX_LEADS_PER_REQUEST,
  type FindMoreLeadsResult,
} from "@/lib/leads/find-more-leads";
import { createGooglePlacesClient } from "@/lib/leads/google-places";
import { LeadSearchBusyError } from "@/lib/leads/search-lock";
import { countOpenSearches, type SearchArea } from "@/lib/leads/search-tasks";

import { isObjectId, toDay } from "../dates";
import { fail, ok, type ActionResult } from "../result";
import type { LeadDetail, LeadSearchStatus, LeadSummary, LeadView, LeadVisit } from "../types";
import { byPointsThenDistance, REMOVED_REP_NAME, summariseLeads, toLeadView } from "./mappers";

const SEARCH_AREA: SearchArea = { office: OFFICE, radiusKm: LEAD_SEARCH_RADIUS_KM };

/** @returns Every lead with its score and distance, most points first then nearest */
export async function loadLeads(): Promise<LeadView[]> {
  const leads = await db.lead.findMany();
  return leads.map((lead) => toLeadView(lead, OFFICE)).sort(byPointsThenDistance);
}

/** @returns The lead with every stop planned for it, or null when there is no such lead */
export async function loadLead(id: string): Promise<LeadDetail | null> {
  if (!isObjectId(id)) return null;
  const lead = await db.lead.findUnique({ where: { id } });
  if (!lead) return null;
  return { ...toLeadView(lead, OFFICE), visits: await loadVisits(id) };
}

async function loadVisits(leadId: string): Promise<LeadVisit[]> {
  const routeDays = await db.routeDay.findMany({
    where: { stops: { some: { leadId } } },
    include: { plan: { select: { name: true } } },
    orderBy: { date: "asc" },
  });
  const reps = await db.salesRep.findMany({
    where: { id: { in: [...new Set(routeDays.map((day) => day.repId))] } },
    select: { id: true, name: true },
  });
  const repNames = new Map(reps.map((rep) => [rep.id, rep.name]));
  return routeDays.flatMap((day) =>
    day.stops
      .filter((stop) => stop.leadId === leadId)
      .map((stop) => ({
        planId: day.planId,
        planName: day.plan.name,
        repId: day.repId,
        repName: repNames.get(day.repId) ?? REMOVED_REP_NAME,
        date: toDay(day.date),
        start: stop.start,
        status: stop.status,
      })),
  );
}

/** @returns Lead counts: total, per band, with a phone, with known hours */
export async function loadLeadSummary(): Promise<LeadSummary> {
  return summariseLeads(await loadLeads());
}

/** @returns How many leads can be added for free, and how many searches are still unrun */
export async function loadLeadSearchStatus(): Promise<LeadSearchStatus> {
  const [readyWithoutSearching, openSearches] = await Promise.all([
    countReadyCandidates(db, SEARCH_AREA),
    countOpenSearches(db, SEARCH_AREA),
  ]);
  return { readyWithoutSearching, openSearches };
}

/**
 * Add up to `count` leads, from stored places first and then from new Google searches.
 *
 * @param count - A whole number from 1 to MAX_LEADS_PER_REQUEST
 * @returns What was added, or a failure with reason "busy" when a search is already running
 */
export async function runFindMoreLeads(count: unknown): Promise<ActionResult<FindMoreLeadsResult>> {
  const isValidCount =
    typeof count === "number" && Number.isInteger(count) && count >= 1 && count <= MAX_LEADS_PER_REQUEST;
  if (!isValidCount) {
    const message = `Enter a whole number of leads from 1 to ${MAX_LEADS_PER_REQUEST}.`;
    return fail(message, "invalid", { count: message });
  }
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return fail("Lead search is not set up yet. Ask whoever runs Rounds to add the Google key, then try again.");
  }
  try {
    const result = await findMoreLeads(count, {
      db,
      places: createGooglePlacesClient(apiKey),
      area: SEARCH_AREA,
    });
    if (result.stoppedBecause === "search_failed" && result.added === 0) {
      console.error("Find more leads failed:", result.error);
      return fail("Google did not answer the search, so no leads were added. Try again in a few minutes.");
    }
    return ok(result);
  } catch (error) {
    if (error instanceof LeadSearchBusyError) {
      return fail("A lead search is already running. Wait for it to finish, then try again.", "busy");
    }
    throw error;
  }
}
