import { describe, expect, it } from "vitest";
import {
  customOfficeTypeId,
  isOfficeType,
  officeTypeLabel,
  CATEGORIES,
  LEGACY_SEARCH_LABELS,
  categoryLabel,
  customLineId,
  findCategory,
  ownsTargets,
  readProfile,
  searchLabelsFor,
  selectableCategories,
} from "../catalog";
import { defaultTargets, suggestProfile } from "../office-profile";
import { findSearch, placeFitsLine, teamLinesFor } from "../searches";

describe("catalog", () => {
  it("gives every search a label that no other category shares", () => {
    const labels = CATEGORIES.flatMap((category) => category.targets.map((target) => target.label));
    const duplicates = labels.filter((label, index) => labels.indexOf(label) !== index);
    expect(duplicates).toEqual([]);
  });

  it("keeps every search the old teams ran", () => {
    const labels = new Set(CATEGORIES.flatMap((category) => category.targets.map((target) => target.label)));
    const generic = new Set(["wholesale", "distributor"]);
    for (const label of LEGACY_SEARCH_LABELS) expect(labels.has(label) || generic.has(label)).toBe(true);
  });

  it("offers a few business types for each selectable line", () => {
    for (const category of selectableCategories()) expect(category.targets.length).toBeGreaterThan(1);
  });

  it("accepts only business types the chosen lines own, at least one for each line", () => {
    expect(ownsTargets(["SHOES"], ["shoe store"])).toBe(true);
    expect(ownsTargets(["SHOES"], ["cleaning supplies"])).toBe(false);
    expect(ownsTargets(["SHOES"], [])).toBe(false);
    expect(ownsTargets(["SHOES"], ["shoe store", "shoe store"])).toBe(false);
    expect(ownsTargets(["PANTRY"], ["grocery wholesale"])).toBe(false);
    expect(ownsTargets(["SHOES", "APPAREL"], ["shoe store", "boutique"])).toBe(true);
    // Clothing has nothing ticked, so it would never be searched.
    expect(ownsTargets(["SHOES", "APPAREL"], ["shoe store"])).toBe(false);
  });

  it("reads a stored profile defensively, old single-line profiles included", () => {
    expect(readProfile(null)).toBeNull();
    expect(readProfile({ officeType: "SHOP", category: "SHOES", targets: ["shoe store"] })).toBeNull();
    expect(readProfile({ officeType: "RETAIL", category: "SHOES", targets: ["cleaning supplies"] })).toBeNull();
    expect(readProfile({ officeType: "RETAIL", category: "SHOES", targets: ["shoe store", "gone"] })).toEqual({
      officeTypes: ["RETAIL"],
      categories: ["SHOES"],
      targets: ["shoe store"],
    });
    expect(
      readProfile({
        officeType: "WHOLESALE",
        officeTypes: ["WHOLESALE", "RETAIL"],
        category: "SHOES",
        categories: ["SHOES", "PHARMACY"],
        targets: ["shoe store"],
      }),
    ).toEqual({ officeTypes: ["WHOLESALE", "RETAIL"], categories: ["SHOES"], targets: ["shoe store"] });
  });

  it("runs the original searches for a team without a profile, and only its own with one", () => {
    expect(searchLabelsFor(null)).toBe(LEGACY_SEARCH_LABELS);
    expect(searchLabelsFor({ officeTypes: ["RETAIL"], categories: ["SHOES"], targets: ["shoe store"] })).toEqual(["shoe store"]);
  });
});

describe("kinds of office the admin types", () => {
  it("makes an id from the name and reads it back", () => {
    expect(customOfficeTypeId("  Franchise  Outlet ")).toBe("CUSTOM:franchise outlet");
    expect(customOfficeTypeId("x")).toBeNull();
    expect(officeTypeLabel("CUSTOM:franchise outlet")).toBe("Franchise outlet");
    expect(officeTypeLabel("WHOLESALE")).toBe("Wholesale");
    expect(isOfficeType("CUSTOM:franchise")).toBe(true);
    expect(isOfficeType("CUSTOM:Bad!")).toBe(false);
    expect(readProfile({ officeTypes: ["CUSTOM:franchise"], categories: ["SHOES"], targets: ["shoe store"] })).toMatchObject({
      officeTypes: ["CUSTOM:franchise"],
    });
  });
});

describe("product lines the admin types", () => {
  it("turns a typed name into a line with its own searches", () => {
    const id = customLineId("  School   Bags ");
    expect(id).toBe("CUSTOM:school bags");
    const line = findCategory(id!)!;
    expect(line.label).toBe("School bags");
    expect(categoryLabel(id!)).toBe("School bags");
    expect(line.targets.map((target) => target.query)).toEqual(["school bags shop", "school bags wholesaler"]);
    expect(findSearch(line.targets[0].label)).toEqual({ label: line.targets[0].label, query: "school bags shop", category: id });
    expect(ownsTargets([id!, "SHOES"], [line.targets[1].label, "shoe store"])).toBe(true);
  });

  it("refuses names that cannot be searched", () => {
    expect(customLineId("ab")).toBeNull();
    expect(customLineId("<script>")).toBeNull();
    expect(customLineId("x".repeat(41))).toBeNull();
    expect(findCategory("CUSTOM:Not Normalised")).toBeUndefined();
  });
});

describe("matching a place to the office's lines", () => {
  const shoes = findCategory("SHOES")!;
  it("keeps a shoe shop and drops the pharmacy a shoe search turned up", () => {
    expect(placeFitsLine({ name: "Bata", primaryType: "shoe_store", types: ["shoe_store", "store"] }, shoes)).toBe(true);
    expect(placeFitsLine({ name: "Ason Traders", primaryType: "store", types: ["store"] }, shoes)).toBe(true);
    expect(placeFitsLine({ name: "Life Care Pharmacy", primaryType: "pharmacy", types: ["pharmacy", "store"] }, shoes)).toBe(false);
    expect(placeFitsLine({ name: "Hotel Yak", primaryType: "lodging", types: ["lodging"] }, shoes)).toBe(false);
    // The name wins over a stray type.
    expect(placeFitsLine({ name: "Gogo Jutta Ghar", primaryType: "clothing_store", types: ["clothing_store"] }, shoes)).toBe(true);
  });

  it("gives a lead only the team's own lines that it fits", () => {
    const pharmacy = { name: "Life Care Pharmacy", primaryType: "pharmacy", types: ["pharmacy"] };
    const shop = { name: "Step In", primaryType: "shoe_store", types: ["shoe_store"] };
    expect(teamLinesFor(pharmacy, ["shoe store"], ["shoe store"])).toEqual([]);
    expect(teamLinesFor(shop, ["shoe store", "pharmacy"], ["shoe store"])).toEqual(["SHOES"]);
    expect(teamLinesFor(shop, ["pharmacy"], ["shoe store"])).toEqual([]);
  });

  it("reads lines from the name for the old general searches", () => {
    const bags = { name: "Hamro Bags", primaryType: "store", types: ["store"] };
    expect(teamLinesFor(bags, ["wholesale"], LEGACY_SEARCH_LABELS)).toEqual(["PACKAGING"]);
    expect(teamLinesFor({ ...bags, name: "Bagmati Traders" }, ["wholesale"], LEGACY_SEARCH_LABELS)).toEqual([]);
  });
});

describe("suggestProfile", () => {
  it("reads a shoe store from Google's types and the name", () => {
    const suggestion = suggestProfile({
      name: "Gogo Jutta Ghar",
      types: ["shoe_store", "store", "point_of_interest"],
      primaryType: "shoe_store",
      primaryTypeLabel: "Shoe store",
    });
    expect(suggestion.officeType).toBe("RETAIL");
    expect(suggestion.categories[0]).toBe("SHOES");
    expect(suggestion.googleLabel).toBe("Shoe store");
  });

  it("reads a wholesaler by name", () => {
    expect(suggestProfile({ name: "Bagmati Traders", types: [], primaryType: null, primaryTypeLabel: null }).officeType).toBe("WHOLESALE");
  });

  it("reads what a plainly named place sells from Google's summary and reviews", () => {
    const facts = { name: "ABC Enterprises", types: ["store"], primaryType: "store", primaryTypeLabel: "Store" };
    expect(suggestProfile(facts).categories).toEqual([]);
    expect(suggestProfile({ ...facts, summary: "Wholesale footwear and sandals." }).categories[0]).toBe("SHOES");
    // Reviews alone are too weak to decide.
    expect(suggestProfile({ ...facts, reviewText: "Good shoes" }).categories).toEqual([]);
    expect(suggestProfile({ ...facts, summary: "Footwear dealer", reviewText: "Good shoes" }).categories[0]).toBe("SHOES");
  });

  it("suggests nothing when nothing points anywhere", () => {
    const suggestion = suggestProfile({ name: "P856+3Q9", types: [], primaryType: null, primaryTypeLabel: null });
    expect(suggestion.categories).toEqual([]);
  });
});

describe("defaultTargets", () => {
  it("points a wholesaler at shops first, and a shop at everything", () => {
    const all = CATEGORIES.find((category) => category.id === "SHOES")!.targets.map((target) => target.label);
    const wholesale = defaultTargets("SHOES", ["WHOLESALE"]);
    expect(wholesale.length).toBeGreaterThan(0);
    expect(wholesale.length).toBeLessThan(all.length);
    expect(wholesale.every((label) => all.includes(label))).toBe(true);
    expect(defaultTargets("SHOES", ["RETAIL"])).toEqual(all);
    // A wholesaler that also has a shop sells to everyone.
    expect(defaultTargets("SHOES", ["WHOLESALE", "RETAIL"])).toEqual(all);
  });
});
