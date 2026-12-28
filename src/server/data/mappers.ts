import type { Lead, SalesRep } from "@prisma/client";

import { scoreLead, type EngineLead } from "@/lib/engine";
import { distanceKm, offsetKm, type LatLng } from "@/lib/geo";

import type {
  LeadSummary,
  LeadView,
  PlanLead,
  PlanProgress,
  PlanRep,
  RepAccount,
  RepJourneySummary,
  RepView,
  VisitStatus,
} from "../types";

const KM_DECIMALS_FACTOR = 100;
/** Shown for a rep that was deleted after a plan was made. */
export const REMOVED_REP_NAME = "Removed rep";
/** A neutral grey, so a removed rep never looks like one of the palette colours. */
export const REMOVED_REP_COLOR = "#8a8f98";

/** @returns Km rounded to two decimals */
export function roundKm(km: number): number {
  // "|| 0" turns the -0 that rounding a tiny negative gives into plain 0.
  return Math.round(km * KM_DECIMALS_FACTOR) / KM_DECIMALS_FACTOR || 0;
}

/** @returns The fields of a stored lead that the planning engine reads */
export function toEngineLead(lead: Lead): EngineLead {
  return {
    id: lead.id,
    name: lead.name,
    lat: lead.lat,
    lng: lead.lng,
    categories: lead.categories,
    reviewCount: lead.reviewCount,
    rating: lead.rating,
    phone: lead.phone,
    openingHours: lead.openingHours,
  };
}

/**
 * @param office - The pin distances are measured from
 * @returns The lead with its score and its position relative to the office
 */
export function toLeadView(lead: Lead, office: LatLng): LeadView {
  const { eastKm, northKm } = offsetKm(office, lead);
  return {
    id: lead.id,
    name: lead.name,
    categories: lead.categories,
    address: lead.address,
    lat: lead.lat,
    lng: lead.lng,
    phone: lead.phone,
    website: lead.website,
    mapsUrl: lead.mapsUrl,
    rating: lead.rating,
    reviewCount: lead.reviewCount,
    openingHours: lead.openingHours,
    score: scoreLead(toEngineLead(lead)),
    distanceKm: roundKm(distanceKm(office, lead)),
    eastKm: roundKm(eastKm),
    northKm: roundKm(northKm),
    gridKm: roundKm(Math.abs(eastKm) + Math.abs(northKm)),
    createdAt: lead.createdAt.toISOString(),
  };
}

/** Sort order for lead lists: most points first, then nearest, then by name so ties never shuffle. */
export function byPointsThenDistance(a: LeadView, b: LeadView): number {
  return b.score.points - a.score.points || a.distanceKm - b.distanceKm || a.name.localeCompare(b.name);
}

/** @returns Counts for the lead header: total, per band, with a phone, with known hours */
export function summariseLeads(leads: LeadView[]): LeadSummary {
  const inBand = (band: LeadView["score"]["band"]) => leads.filter((lead) => lead.score.band === band).length;
  return {
    total: leads.length,
    high: inBand("HIGH"),
    medium: inBand("MEDIUM"),
    low: inBand("LOW"),
    withPhone: leads.filter((lead) => lead.phone !== null).length,
    withHours: leads.filter((lead) => lead.openingHours !== null).length,
  };
}

/** @returns The lead fields a plan screen shows for a stop or a backlog row */
export function toPlanLead(lead: Lead): PlanLead {
  return {
    id: lead.id,
    name: lead.name,
    address: lead.address,
    lat: lead.lat,
    lng: lead.lng,
    phone: lead.phone,
    mapsUrl: lead.mapsUrl,
    categories: lead.categories,
    score: scoreLead(toEngineLead(lead)),
    openingHours: lead.openingHours,
  };
}

/** @returns Stops counted by status */
export function countProgress(statuses: VisitStatus[]): PlanProgress {
  const count = (status: VisitStatus) => statuses.filter((each) => each === status).length;
  return {
    planned: count("PLANNED"),
    visited: count("VISITED"),
    skipped: count("SKIPPED"),
    notInterested: count("NOT_INTERESTED"),
  };
}

/** @returns The rep with visit counts taken from the statuses of all their stops */
export function toRepView(
  rep: SalesRep,
  stopStatuses: VisitStatus[],
  account: RepAccount | null = null,
  lastJourney: RepJourneySummary | null = null,
): RepView {
  const progress = countProgress(stopStatuses);
  return {
    id: rep.id,
    name: rep.name,
    phone: rep.phone,
    color: rep.color,
    active: rep.active,
    createdAt: rep.createdAt.toISOString(),
    plannedVisits: progress.planned,
    doneVisits: progress.visited,
    closedVisits: progress.skipped + progress.notInterested,
    account,
    lastJourney,
  };
}

/**
 * @param rep - The stored rep, or undefined when the rep was deleted after the plan was made
 * @returns The rep as a plan shows it, with a placeholder for a deleted rep
 */
export function toPlanRep(repId: string, rep: SalesRep | undefined): PlanRep {
  if (!rep) return { id: repId, name: REMOVED_REP_NAME, color: REMOVED_REP_COLOR, active: false };
  return { id: rep.id, name: rep.name, color: rep.color, active: rep.active };
}
