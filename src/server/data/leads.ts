import { db } from "@/lib/db";
import {
  countReadyCandidates,
  findMoreLeads,
  MAX_LEADS_PER_REQUEST,
  type FindMoreLeadsResult,
} from "@/lib/leads/find-more-leads";
import { createGooglePlacesClient } from "@/lib/leads/google-places";
import { searchLabelsFor } from "@/lib/leads/catalog";
import { LeadSearchBusyError } from "@/lib/leads/search-lock";
import { countOpenSearches, type SearchArea } from "@/lib/leads/search-tasks";

import { isObjectId, toDay } from "../dates";
import { fail, ok, type ActionResult } from "../result";
import { toSaleView } from "./plan-logic";
import type { LeadDetail, LeadSearchStatus, LeadSummary, LeadView, LeadVisit } from "../types";
import { byPointsThenDistance, REMOVED_REP_NAME, summariseLeads, toLeadView } from "./mappers";
import { loadOffice, loadWorkspace, NO_OFFICE } from "./workspaces";

/**
 * Where and for what a team searches: around its office, out to its own radius, running only the
 * business types it chose (or the original searches for a team that has not chosen yet).
 *
 * @returns The area, or null until the team has an office
 */
async function loadSearchArea(workspaceId: string): Promise<SearchArea | null> {
  const team = await loadWorkspace(workspaceId);
  if (!team?.office) return null;
  return { office: team.office, radiusKm: team.radiusKm, labels: searchLabelsFor(team.profile) };
}

/**
 * @returns The team's leads with score and distance, most points first then nearest. Empty until the
 *   team has an office, because distances are measured from it.
 */
export async function loadLeads(workspaceId: string): Promise<LeadView[]> {
  const office = await loadOffice(workspaceId);
  if (!office) return [];
  const leads = await db.lead.findMany({ where: { workspaceId } });
  return leads.map((lead) => toLeadView(lead, office)).sort(byPointsThenDistance);
}

/** @returns The lead with every stop planned for it, or null when there is no such lead */
export async function loadLead(workspaceId: string, id: string): Promise<LeadDetail | null> {
  if (!isObjectId(id)) return null;
  const [lead, office] = await Promise.all([db.lead.findFirst({ where: { id, workspaceId } }), loadOffice(workspaceId)]);
  if (!lead || !office) return null;
  return { ...toLeadView(lead, office), visits: await loadVisits(workspaceId, id) };
}

async function loadVisits(workspaceId: string, leadId: string): Promise<LeadVisit[]> {
  const routeDays = await db.routeDay.findMany({
    where: { workspaceId, stops: { some: { leadId } } },
    include: { plan: { select: { name: true } } },
    orderBy: { date: "asc" },
  });
  const reps = await db.salesRep.findMany({
    where: { workspaceId, id: { in: [...new Set(routeDays.map((day) => day.repId))] } },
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
        sale: toSaleView(stop.sale),
      })),
  );
}

/** @returns Lead counts: total, per band, with a phone, with known hours */
export async function loadLeadSummary(workspaceId: string): Promise<LeadSummary> {
  return summariseLeads(await loadLeads(workspaceId));
}

/** @returns How many leads can be added for free, and how many searches are still unrun */
export async function loadLeadSearchStatus(workspaceId: string): Promise<LeadSearchStatus> {
  const area = await loadSearchArea(workspaceId);
  if (!area) return { readyWithoutSearching: 0, openSearches: 0 };
  const [readyWithoutSearching, openSearches] = await Promise.all([
    countReadyCandidates(db, area, workspaceId),
    countOpenSearches(db, area),
  ]);
  return { readyWithoutSearching, openSearches };
}

/**
 * Add up to `count` leads, from stored places first and then from new Google searches.
 *
 * @param workspaceId - The team the leads are added for, searched around its office
 * @param count - A whole number from 1 to MAX_LEADS_PER_REQUEST
 * @returns What was added, or a failure with reason "busy" when a search is already running
 */
export async function runFindMoreLeads(workspaceId: string, count: unknown): Promise<ActionResult<FindMoreLeadsResult>> {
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
  const area = await loadSearchArea(workspaceId);
  if (!area) return fail(NO_OFFICE, "invalid");
  try {
    const result = await findMoreLeads(count, {
      db,
      places: createGooglePlacesClient(apiKey),
      area,
      workspaceId,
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
