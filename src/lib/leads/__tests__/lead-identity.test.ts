import { describe, expect, it } from "vitest";

import {
  BusinessIndex,
  isSameBusiness,
  normalizeName,
  normalizePhone,
  normalizeWebsite,
  type BusinessIdentity,
} from "../lead-identity";

/** Thamel, Kathmandu. About 0.0009 degrees of latitude is 100 m. */
const SHOP = { lat: 27.7149, lng: 85.3123 };
const NEXT_DOOR = { lat: SHOP.lat + 0.0005, lng: SHOP.lng };
const ACROSS_TOWN = { lat: SHOP.lat + 0.02, lng: SHOP.lng };

function identity(overrides: Partial<BusinessIdentity> = {}): BusinessIdentity {
  return { ...SHOP, name: "kcfootwear", phone: null, website: null, ...overrides };
}

describe("normalizeName", () => {
  it("folds case, punctuation and company suffixes", () => {
    expect(normalizeName("Diva Shoes Pvt. Ltd.")).toBe(normalizeName("diva shoes"));
    expect(normalizeName("IMPERIAL SHOES ( WHOLESALE SHOP)")).toBe("imperialshoeswholesaleshop");
  });

  it("keeps Devanagari letters", () => {
    expect(normalizeName("न्यु श्री गणपति स्टोर")).not.toBeNull();
  });

  it("is null for an empty name", () => {
    expect(normalizeName("  -- ")).toBeNull();
    expect(normalizeName(undefined)).toBeNull();
  });
});

describe("normalizePhone", () => {
  it("matches a number written with and without the country code", () => {
    expect(normalizePhone("+977 1-4412345")).toBe(normalizePhone("01-4412345"));
  });

  it("ignores numbers too short to tell shops apart", () => {
    expect(normalizePhone("123")).toBeNull();
  });
});

describe("normalizeWebsite", () => {
  it("drops scheme, www, query and trailing slash", () => {
    expect(normalizeWebsite("https://www.Example.com/shop/?ref=maps")).toBe("example.com/shop");
  });

  it("is null for text that is not a URL", () => {
    expect(normalizeWebsite("not a url")).toBeNull();
  });
});

describe("isSameBusiness", () => {
  it("matches two listings of one shop next door to each other", () => {
    expect(isSameBusiness(identity(), identity(NEXT_DOOR))).toBe(true);
  });

  it("matches on phone or website when the names differ", () => {
    const phone = "14412345";
    expect(isSameBusiness(identity({ name: "a", phone }), identity({ ...NEXT_DOOR, name: "b", phone }))).toBe(true);
    const website = "kcfootwear.com";
    expect(isSameBusiness(identity({ name: "a", website }), identity({ name: "b", website }))).toBe(true);
  });

  it("keeps branches of a chain across town apart", () => {
    expect(isSameBusiness(identity(), identity(ACROSS_TOWN))).toBe(false);
  });

  it("keeps different shops at one address apart", () => {
    expect(isSameBusiness(identity({ name: "a" }), identity({ name: "b" }))).toBe(false);
  });
});

describe("BusinessIndex", () => {
  it("finds a business once added, and a copy does not change the original", () => {
    const index = new BusinessIndex();
    const copy = index.copy();
    copy.add(identity());
    expect(copy.has(identity(NEXT_DOOR))).toBe(true);
    expect(index.has(identity(NEXT_DOOR))).toBe(false);
  });
});
