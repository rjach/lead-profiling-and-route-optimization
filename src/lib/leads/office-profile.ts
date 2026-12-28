import { CATEGORIES, OFFICE_TYPES, findCategory, type BuiltInOfficeType, type OfficeType } from "./catalog";

/** What Google says about the office the admin picked. */
export type PlaceFacts = {
  name: string;
  types: readonly string[];
  primaryType: string | null;
  /** Google's own wording for the primary type, like "Shoe store". */
  primaryTypeLabel: string | null;
  /** Google's description of the place. Optional so a bare name and types still work. */
  summary?: string | null;
  /** Customer review text. Weak evidence on its own, so it never decides a guess alone. */
  reviewText?: string;
};

/** A guess the admin can change: the kind of office and the product lines it most likely sells. */
export type ProfileSuggestion = {
  officeType: BuiltInOfficeType | null;
  /** Best guess first, at most MAX_CATEGORY_SUGGESTIONS. Empty when nothing points anywhere. */
  categories: string[];
  /** Google's label for the place, shown so the admin sees what the guess came from. */
  googleLabel: string | null;
};

const MAX_CATEGORY_SUGGESTIONS = 3;
/** A category needs at least a name hint plus a little more, or a Google type, to be suggested. */
const MIN_CATEGORY_SCORE = 2;
const MIN_OFFICE_TYPE_SCORE = 1;

const TYPE_MATCH = 3;
const PRIMARY_TYPE_BONUS = 1;
const NAME_MATCH = 2;
const LABEL_MATCH = 1;
const SUMMARY_MATCH = 2;
const REVIEW_MATCH = 1;

// Local trade words count too: "thok" is wholesale, "udyog" a factory, "pasal" a shop, "jutta" shoes.
const WHOLESALE_NAME = /wholesal|\bthok\b|traders?\b|trading|suppliers?\b|supplies\b|dealers?\b|stockist|agenc(?:y|ies)/i;
const DISTRIBUTOR_NAME = /distribut/i;
const MANUFACTURER_NAME = /manufactur|factory|industr|udyog|udhyog|udhog|\bmills?\b|\bworks\b|producers?\b/i;
const RETAIL_NAME = /\b(?:shop|store|mart|pasal|bhandar|boutique|showroom|emporium|centre|center|ghar)\b/i;

type OfficeTypeScores = Record<BuiltInOfficeType, number>;

function scoreOfficeTypes(facts: PlaceFacts): OfficeTypeScores {
  const scores: OfficeTypeScores = { WHOLESALE: 0, RETAIL: 0, DISTRIBUTOR: 0, MANUFACTURER: 0 };
  const label = facts.primaryTypeLabel ?? "";
  const text = `${facts.name} ${label}`;
  if (facts.types.includes("wholesaler") || /wholesal/i.test(label)) scores.WHOLESALE += 3;
  if (WHOLESALE_NAME.test(facts.name)) scores.WHOLESALE += 2;
  if (DISTRIBUTOR_NAME.test(text)) scores.DISTRIBUTOR += 3;
  if (MANUFACTURER_NAME.test(text)) scores.MANUFACTURER += 3;
  // A category store type ("shoe_store") says the place sells to the public; plain "store" says little.
  const specificStore = facts.types.some((type) => type.endsWith("_store") && type !== "storage");
  if (specificStore) scores.RETAIL += 3;
  else if (facts.types.includes("store")) scores.RETAIL += 1;
  if (RETAIL_NAME.test(facts.name)) scores.RETAIL += 1;
  return scores;
}

function bestOfficeType(scores: OfficeTypeScores): BuiltInOfficeType | null {
  let best: BuiltInOfficeType | null = null;
  let bestScore = MIN_OFFICE_TYPE_SCORE - 1;
  // OFFICE_TYPES is the tie-break: the first listed wins when two score the same.
  for (const { id } of OFFICE_TYPES) {
    if (scores[id] > bestScore) {
      best = id;
      bestScore = scores[id];
    }
  }
  return best;
}

function scoreCategory(
  category: (typeof CATEGORIES)[number],
  facts: PlaceFacts,
): number {
  if (!category.selectable) return 0;
  let score = 0;
  const typeHits = category.googleTypes.filter((type) => facts.types.includes(type));
  if (typeHits.length > 0) score += TYPE_MATCH;
  if (facts.primaryType && category.googleTypes.includes(facts.primaryType)) score += PRIMARY_TYPE_BONUS;
  if (category.keywords?.test(facts.name)) score += NAME_MATCH;
  if (category.keywords && facts.primaryTypeLabel && category.keywords.test(facts.primaryTypeLabel)) score += LABEL_MATCH;
  if (category.keywords && facts.summary && category.keywords.test(facts.summary)) score += SUMMARY_MATCH;
  if (category.keywords && facts.reviewText && category.keywords.test(facts.reviewText)) score += REVIEW_MATCH;
  return score;
}

/**
 * Guesses what an office does from its Google Maps listing. It reads the place types, Google's own
 * label and the business name (including common local trade words), and never decides alone: the
 * admin sees the guess and can change every part of it.
 *
 * @returns The likely kind of office and up to three likely product lines, best first
 */
export function suggestProfile(facts: PlaceFacts): ProfileSuggestion {
  const ranked = CATEGORIES.map((category, order) => ({ id: category.id, order, score: scoreCategory(category, facts) }))
    .filter((entry) => entry.score >= MIN_CATEGORY_SCORE)
    .sort((a, b) => b.score - a.score || a.order - b.order);
  return {
    officeType: bestOfficeType(scoreOfficeTypes(facts)),
    categories: ranked.slice(0, MAX_CATEGORY_SUGGESTIONS).map((entry) => entry.id),
    googleLabel: facts.primaryTypeLabel,
  };
}

/**
 * The business types to tick first. An office that only wholesales or distributes sells to shops, so
 * those come pre-selected. An office that also retails or makes goods starts with every type, since
 * the shops and the trade can both buy.
 *
 * @param officeTypes - The kinds of office chosen so far. None reads like a shop: every type.
 * @returns Search labels of the category, never empty for a real category
 */
export function defaultTargets(categoryId: string, officeTypes: readonly OfficeType[]): string[] {
  const category = findCategory(categoryId);
  if (!category) return [];
  const sellsToShops =
    officeTypes.length > 0 && officeTypes.every((type) => type === "WHOLESALE" || type === "DISTRIBUTOR");
  const shops = category.targets.filter((target) => target.audience === "shops");
  const picked = sellsToShops && shops.length > 0 ? shops : category.targets;
  return picked.map((target) => target.label);
}
