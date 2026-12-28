import type { Prisma } from "@prisma/client";

import { distanceKm, type LatLng } from "@/lib/geo";

import type { GooglePlace } from "./google-places";
import { toWeeklyHours } from "./opening-hours";
import { categoriesFor, teamLinesFor, type PlaceTrade } from "./searches";

const OPERATIONAL = "OPERATIONAL";

// These match "packaging" because they pack parcels, but they do not trade goods.
const EXCLUDED_PRIMARY_TYPES = new Set(["courier_service", "shipping_service"]);

export function placeLocation(place: GooglePlace): LatLng {
  return { lat: place.location.latitude, lng: place.location.longitude };
}

/** @returns What the place says about its trade: name and Google types */
export function placeTrade(place: GooglePlace): PlaceTrade {
  return { name: place.displayName?.text ?? "", primaryType: place.primaryType ?? null, types: place.types ?? [] };
}

/**
 * Decide whether a scraped place may become a lead.
 *
 * @param place - The Places record
 * @param office - The office pin from config
 * @param radiusKm - How far from the office leads are accepted
 * @returns True for an open goods trader inside the radius
 */
export function isLeadCandidate(place: GooglePlace, office: LatLng, radiusKm: number): boolean {
  return (
    place.businessStatus === OPERATIONAL &&
    !EXCLUDED_PRIMARY_TYPES.has(place.primaryType ?? "") &&
    distanceKm(office, placeLocation(place)) <= radiusKm
  );
}

/**
 * Build the lead document for a scraped place.
 *
 * @param place - The Places record
 * @param foundBy - Labels of the searches that returned the place
 * @param workspaceId - The team the lead is added for
 * @param teamLabels - The searches the team runs. Only the team's own lines that the place really fits are
 *   kept, so a pharmacy a shoe search turned up is not filed as shoes.
 * @returns Data ready for `db.lead.createMany`
 */
export function toLeadData(
  place: GooglePlace,
  foundBy: readonly string[],
  workspaceId: string,
  teamLabels?: readonly string[],
): Prisma.LeadCreateManyInput {
  return {
    workspaceId,
    googlePlaceId: place.id,
    name: place.displayName?.text ?? "",
    categories: teamLabels ? teamLinesFor(placeTrade(place), foundBy, teamLabels) : categoriesFor(foundBy),
    address: place.formattedAddress ?? null,
    lat: place.location.latitude,
    lng: place.location.longitude,
    phone: place.nationalPhoneNumber ?? null,
    website: place.websiteUri ?? null,
    mapsUrl: place.googleMapsUri ?? null,
    rating: place.rating ?? null,
    reviewCount: place.userRatingCount ?? 0,
    openingHours: toWeeklyHours(place.regularOpeningHours?.periods),
  };
}
