import { ProductCategory } from "@prisma/client";

/** One Google text search. `category` is the product line it is evidence for. */
export type LeadSearch = {
  label: string;
  query: string;
  category: ProductCategory | null;
};

export const LEAD_SEARCHES: readonly LeadSearch[] = [
  { label: "wholesale", query: "wholesale store", category: null },
  { label: "distributor", query: "distributor", category: null },
  { label: "grocery wholesale", query: "grocery wholesaler", category: ProductCategory.PANTRY },
  { label: "fmcg distributor", query: "FMCG distributor", category: ProductCategory.PANTRY },
  { label: "packaging", query: "packaging supplier", category: ProductCategory.PACKAGING },
  { label: "plastic bags", query: "plastic bag wholesaler", category: ProductCategory.PACKAGING },
  { label: "cleaning supplies", query: "cleaning supplies wholesaler", category: ProductCategory.CLEANING },
  { label: "cleaning products", query: "cleaning products supplier", category: ProductCategory.CLEANING },
];

/** The product lines the sales team sells. Pantry is tracked but is not one of them. */
const IN_SCOPE_CATEGORIES: ReadonlySet<ProductCategory> = new Set([
  ProductCategory.PACKAGING,
  ProductCategory.CLEANING,
]);

const CATEGORY_ORDER: readonly ProductCategory[] = [
  ProductCategory.PACKAGING,
  ProductCategory.CLEANING,
  ProductCategory.PANTRY,
];

export function findSearch(label: string): LeadSearch | undefined {
  return LEAD_SEARCHES.find((search) => search.label === label);
}

export function isInScopeCategory(category: ProductCategory | null): boolean {
  return category !== null && IN_SCOPE_CATEGORIES.has(category);
}

/**
 * Product lines a business matched, worked out from which searches found it.
 *
 * @param foundBy - Labels of the searches that returned the business
 * @returns The matched categories in a fixed order, without repeats
 */
export function categoriesFor(foundBy: readonly string[]): ProductCategory[] {
  const matched = new Set(foundBy.map((label) => findSearch(label)?.category ?? null));
  return CATEGORY_ORDER.filter((category) => matched.has(category));
}

/** True when a business matched at least one product line the team sells. */
export function sellsInScopeProducts(foundBy: readonly string[]): boolean {
  return categoriesFor(foundBy).some(isInScopeCategory);
}
