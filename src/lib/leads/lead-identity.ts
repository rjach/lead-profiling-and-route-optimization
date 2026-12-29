import { distanceKm, type LatLng } from "@/lib/geo";

import type { GooglePlace } from "./google-places";
import { placeLocation } from "./lead-mapper";

/**
 * Google sometimes lists one shop twice: an old pin and a new one, or the owner and a customer each
 * adding it. Two listings this close that share a name, phone or website are treated as one shop.
 * Branches of a chain sit further apart, so each branch stays its own lead.
 */
export const SAME_BUSINESS_RADIUS_KM = 0.2;

/** The fewest digits that make a phone number specific enough to match on. */
const MIN_PHONE_DIGITS = 7;
/** Compare the end of the number, so "+977 1-4412345" and "01-4412345" match: country codes and the leading 0 differ. */
const PHONE_DIGITS_COMPARED = 8;

/** Words that change between two listings of one shop without making it a different shop. */
const NAME_NOISE = /\b(pvt|private|ltd|limited|p\.?\s?ltd|co|company|the|and)\b/giu;

/** What is compared to tell whether two listings are one business. */
export type BusinessIdentity = LatLng & {
  name: string | null;
  phone: string | null;
  website: string | null;
};

/** @returns The name folded to letters and digits, or null when nothing is left */
export function normalizeName(name: string | null | undefined): string | null {
  const folded = (name ?? "").toLowerCase().replace(NAME_NOISE, " ").replace(/[^\p{L}\p{N}]/gu, "");
  return folded.length > 0 ? folded : null;
}

/** @returns The last digits of the number, or null when it is too short to tell shops apart */
export function normalizePhone(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length >= MIN_PHONE_DIGITS ? digits.slice(-PHONE_DIGITS_COMPARED) : null;
}

/** @returns Host and path without scheme, "www.", query or trailing slash, or null when it is not a URL */
export function normalizeWebsite(website: string | null | undefined): string | null {
  if (!website) return null;
  try {
    const url = new URL(website);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const path = url.pathname.replace(/\/+$/, "").toLowerCase();
    return `${host}${path}`;
  } catch {
    return null;
  }
}

/** @returns The identity of a Google listing, with name, phone and website already normalized */
export function placeIdentity(place: GooglePlace): BusinessIdentity {
  return {
    ...placeLocation(place),
    name: normalizeName(place.displayName?.text),
    phone: normalizePhone(place.nationalPhoneNumber),
    website: normalizeWebsite(place.websiteUri),
  };
}

/** @returns The identity of a stored lead, with name, phone and website already normalized */
export function leadIdentity(lead: LatLng & { name: string; phone: string | null; website: string | null }): BusinessIdentity {
  return {
    lat: lead.lat,
    lng: lead.lng,
    name: normalizeName(lead.name),
    phone: normalizePhone(lead.phone),
    website: normalizeWebsite(lead.website),
  };
}

function sharesDetail(a: BusinessIdentity, b: BusinessIdentity): boolean {
  return (
    (a.name !== null && a.name === b.name) ||
    (a.phone !== null && a.phone === b.phone) ||
    (a.website !== null && a.website === b.website)
  );
}

/**
 * @returns True when two listings are one business: close together and sharing a name, phone or website
 */
export function isSameBusiness(a: BusinessIdentity, b: BusinessIdentity): boolean {
  return sharesDetail(a, b) && distanceKm(a, b) <= SAME_BUSINESS_RADIUS_KM;
}

/** The businesses a team already has, to check new listings against. */
export class BusinessIndex {
  private readonly known: BusinessIdentity[];

  constructor(known: Iterable<BusinessIdentity> = []) {
    this.known = [...known];
  }

  /** @returns True when the listing is a business already in the index */
  has(identity: BusinessIdentity): boolean {
    return this.known.some((each) => isSameBusiness(each, identity));
  }

  add(identity: BusinessIdentity): void {
    this.known.push(identity);
  }

  /** @returns A separate index with the same businesses, to try a pick without changing this one */
  copy(): BusinessIndex {
    return new BusinessIndex(this.known);
  }
}
