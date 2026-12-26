import type { Band, EngineLead, LeadScore, ScoredLead } from "./types";

const PACKAGING_POINTS = 3;
const CLEANING_POINTS = 3;
const CONTACT_POINTS = 1;

// "bag" needs word edges, otherwise every "Bagmati" trader would count.
const PACKAGING_KEYWORDS = /packag|plastic|carton|\bbags?\b|paper cup|wrap|polythene/i;
const CLEANING_KEYWORDS = /clean|hygiene|sanit|detergent|soap|chemical|housekeeping|tissue/i;

// Review counts are thin (median about 3, a quarter have none), so the steps
// sit low: a handful of reviews already marks a business people deal with.
const REVIEWS_FOR_DEMAND = [1, 5, 20] as const;
const POOR_RATING_BELOW = 3.5;
const POOR_RATING_PENALTY = 1;

// Tuned on the 400 Kathmandu leads: 16 percent HIGH, 42 percent MEDIUM. HIGH
// always has product fit, because demand and contact alone reach only 4.
const HIGH_BAND_FROM = 6;
const MEDIUM_BAND_FROM = 3;

/**
 * Rate how much a lead is worth a visit.
 *
 * @returns Points from 0 to 10 (product fit up to 6, demand up to 3, contact 1),
 *   the band they fall in, the parts, and plain-language reasons to visit
 */
export function scoreLead(lead: EngineLead): LeadScore {
  const sellsPackaging = lead.categories.includes("PACKAGING") || PACKAGING_KEYWORDS.test(lead.name);
  const sellsCleaning = lead.categories.includes("CLEANING") || CLEANING_KEYWORDS.test(lead.name);
  const productFit = (sellsPackaging ? PACKAGING_POINTS : 0) + (sellsCleaning ? CLEANING_POINTS : 0);
  const demand = demandPoints(lead);
  const contact = lead.phone ? CONTACT_POINTS : 0;
  const points = productFit + demand + contact;
  const reasons = [
    productReason(sellsPackaging, sellsCleaning),
    reviewReason(lead),
    contact > 0 ? "Phone number listed" : null,
  ].filter((reason): reason is string => reason !== null);
  return { points, band: bandFor(points), parts: { productFit, demand, contact }, reasons };
}

/** @returns The lead with its score attached */
export function withScore(lead: EngineLead): ScoredLead {
  return { ...lead, score: scoreLead(lead) };
}

/** @returns True for the bands that get visited: HIGH and MEDIUM */
export function isWorthVisiting(lead: ScoredLead): boolean {
  return lead.score.band !== "LOW";
}

function demandPoints(lead: EngineLead): number {
  const fromReviews = REVIEWS_FOR_DEMAND.filter((needed) => lead.reviewCount >= needed).length;
  const isPoorlyRated = lead.rating !== null && lead.rating < POOR_RATING_BELOW;
  return Math.max(0, fromReviews - (isPoorlyRated ? POOR_RATING_PENALTY : 0));
}

function bandFor(points: number): Band {
  if (points >= HIGH_BAND_FROM) return "HIGH";
  if (points >= MEDIUM_BAND_FROM) return "MEDIUM";
  return "LOW";
}

function productReason(sellsPackaging: boolean, sellsCleaning: boolean): string | null {
  if (sellsPackaging && sellsCleaning) return "Sells packaging and cleaning supplies";
  if (sellsPackaging) return "Sells packaging supplies";
  if (sellsCleaning) return "Sells cleaning supplies";
  return null;
}

function reviewReason(lead: EngineLead): string | null {
  if (lead.reviewCount <= 0) return null;
  const count = `${lead.reviewCount} Google ${lead.reviewCount === 1 ? "review" : "reviews"}`;
  return lead.rating === null ? count : `${count}, rated ${lead.rating.toFixed(1)}`;
}
