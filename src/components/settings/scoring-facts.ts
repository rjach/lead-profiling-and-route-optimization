import { scoreLead, type Band, type EngineLead } from "@/lib/engine";

// The point values are private to the scoring module. Reading them back out of `scoreLead`
// keeps this page true when they are retuned.

const REVIEW_COUNTS_TO_TRY = 200;
const GOOD_RATING = 5;
const POOR_RATING = 1;
const RATING_STEP = 0.1;
const MAX_POINTS = 10;

const BLANK_LEAD: EngineLead = {
  id: "example",
  name: "Example",
  lat: 0,
  lng: 0,
  categories: [],
  reviewCount: 0,
  rating: null,
  phone: null,
  openingHours: null,
};

const partsOf = (lead: Partial<EngineLead>) => scoreLead({ ...BLANK_LEAD, ...lead }).parts;
const demandAt = (reviewCount: number, rating: number) => partsOf({ reviewCount, rating }).demand;

export interface ReviewStep {
  /** Reviews needed. */
  reviews: number;
  points: number;
}

function findReviewSteps(): ReviewStep[] {
  const steps: ReviewStep[] = [];
  for (let reviews = 1; reviews <= REVIEW_COUNTS_TO_TRY; reviews++) {
    const points = demandAt(reviews, GOOD_RATING);
    if (points > (steps.at(-1)?.points ?? 0)) steps.push({ reviews, points });
  }
  return steps;
}

function findPoorRatingLimit(): number {
  const full = demandAt(REVIEW_COUNTS_TO_TRY, GOOD_RATING);
  let rating = POOR_RATING;
  while (rating < GOOD_RATING && demandAt(REVIEW_COUNTS_TO_TRY, rating) < full) {
    rating = Number((rating + RATING_STEP).toFixed(1));
  }
  return rating;
}

function findBandFloors(): Record<Band, number> {
  const floors: Record<Band, number> = { HIGH: MAX_POINTS, MEDIUM: MAX_POINTS, LOW: MAX_POINTS };
  const categorySets: EngineLead["categories"][] = [[], ["PACKAGING"], ["CLEANING"], ["PACKAGING", "CLEANING"]];
  for (const categories of categorySets) {
    for (const phone of [null, "1"]) {
      for (const reviewCount of [0, ...findReviewSteps().map((step) => step.reviews)]) {
        const { points, band } = scoreLead({ ...BLANK_LEAD, categories, phone, reviewCount });
        floors[band] = Math.min(floors[band], points);
      }
    }
  }
  return floors;
}

/** The scoring rules as numbers to print. */
export function getScoringFacts() {
  return {
    maxPoints: MAX_POINTS,
    packaging: partsOf({ categories: ["PACKAGING"] }).productFit,
    cleaning: partsOf({ categories: ["CLEANING"] }).productFit,
    phone: partsOf({ phone: "1" }).contact,
    reviewSteps: findReviewSteps(),
    poorRatingBelow: findPoorRatingLimit(),
    poorRatingPenalty: demandAt(REVIEW_COUNTS_TO_TRY, GOOD_RATING) - demandAt(REVIEW_COUNTS_TO_TRY, POOR_RATING),
    bandFloors: findBandFloors(),
  };
}
