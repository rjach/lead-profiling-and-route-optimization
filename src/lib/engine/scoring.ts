import { findCategory, type SellsAs } from "@/lib/leads/catalog";

import type { Band, EngineLead, LeadScore, ScoredLead } from "./types";

/** Points for each product line a lead sells, up to MAX_PRODUCT_LINES lines. */
const PRODUCT_LINE_POINTS = 3;
const MAX_PRODUCT_LINES = 2;
const CONTACT_POINTS = 1;

/**
 * A lead's `categories` are the product lines of its own team that it sells: the lead search writes only
 * those, and rewrites them when the team changes what it sells. So every line counted here is one the
 * office sells, and a shoe office never earns points for a pharmacy.
 */
const OUT_OF_SCOPE_CATEGORIES: ReadonlySet<string> = new Set(["PANTRY"]);

// Review counts are thin (median about 3, a quarter have none), so the steps
// sit low: a handful of reviews already marks a business people deal with.
const REVIEWS_FOR_DEMAND = [1, 5, 20] as const;
const POOR_RATING_BELOW = 3.5;
const POOR_RATING_PENALTY = 1;

// Tuned on the 400 Kathmandu leads: 16 percent HIGH, 42 percent MEDIUM. Both
// need product fit: demand and contact alone reach only 4, and a lead that sells
// nothing the office sells is LOW whatever its points.
const HIGH_BAND_FROM = 6;
const MEDIUM_BAND_FROM = 3;

/**
 * Rate how much a lead is worth a visit.
 *
 * @param lead - The lead, whose `categories` are the office's product lines it sells
 * @returns Points from 0 to 10 (product fit up to 6, demand up to 3, contact 1),
 *   the band they fall in (always LOW without product fit), the parts, and plain-language reasons to visit
 */
export function scoreLead(lead: EngineLead): LeadScore {
  const sold = productLinesSold(lead);
  const productFit = Math.min(sold.length, MAX_PRODUCT_LINES) * PRODUCT_LINE_POINTS;
  const demand = demandPoints(lead);
  const contact = lead.phone ? CONTACT_POINTS : 0;
  const points = productFit + demand + contact;
  const reasons = [productReason(sold), reviewReason(lead), contact > 0 ? "Phone number listed" : null].filter(
    (reason): reason is string => reason !== null,
  );
  return { points, band: bandFor(points, productFit > 0), parts: { productFit, demand, contact }, reasons };
}

/** @returns The lead with its score attached */
export function withScore(lead: EngineLead): ScoredLead {
  return { ...lead, score: scoreLead(lead) };
}

/** @returns True for the bands that get visited: HIGH and MEDIUM */
export function isWorthVisiting(lead: ScoredLead): boolean {
  return lead.score.band !== "LOW";
}

/** @returns The ids of the office's product lines the lead sells, without repeats */
function productLinesSold(lead: EngineLead): string[] {
  return [...new Set(lead.categories)].filter((category) => !OUT_OF_SCOPE_CATEGORIES.has(category));
}

function demandPoints(lead: EngineLead): number {
  const fromReviews = REVIEWS_FOR_DEMAND.filter((needed) => lead.reviewCount >= needed).length;
  const isPoorlyRated = lead.rating !== null && lead.rating < POOR_RATING_BELOW;
  return Math.max(0, fromReviews - (isPoorlyRated ? POOR_RATING_PENALTY : 0));
}

/** A lead that sells nothing the office sells is never worth a trip, however well reviewed it is. */
function bandFor(points: number, sellsOfficeLine: boolean): Band {
  if (!sellsOfficeLine) return "LOW";
  if (points >= HIGH_BAND_FROM) return "HIGH";
  if (points >= MEDIUM_BAND_FROM) return "MEDIUM";
  return "LOW";
}

/** "Sells packaging and cleaning supplies", "Sells shoes", "Sells shoes and clothing". */
function productReason(sold: readonly string[]): string | null {
  const phrases = sold.map((id) => findCategory(id)?.sellsAs).filter((each): each is SellsAs => each !== undefined);
  if (phrases.length === 0) return null;
  const [first, second] = phrases;
  const shareNoun = second !== undefined && first.noun !== "" && first.noun === second.noun;
  const text = shareNoun ? `${first.stem} and ${second.stem} ${first.noun}` : phrases.map(phrase).join(" and ");
  return `Sells ${text}`;
}

function phrase({ stem, noun }: SellsAs): string {
  return noun ? `${stem} ${noun}` : stem;
}

function reviewReason(lead: EngineLead): string | null {
  if (lead.reviewCount <= 0) return null;
  const count = `${lead.reviewCount} Google ${lead.reviewCount === 1 ? "review" : "reviews"}`;
  return lead.rating === null ? count : `${count}, rated ${lead.rating.toFixed(1)}`;
}
