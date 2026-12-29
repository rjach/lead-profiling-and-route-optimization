import { describe, expect, it } from "vitest";

import { splitAtStops } from "../route-legs";

const OFFICE = { lat: 27.71, lng: 85.31 };
const A = { lat: 27.711, lng: 85.31 };
const B = { lat: 27.711, lng: 85.312 };

describe("splitAtStops", () => {
  it("cuts straight lines into one leg per drive, office to office", () => {
    expect(splitAtStops([OFFICE, A, B, OFFICE], [A, B])).toEqual([
      [OFFICE, A],
      [A, B],
      [B, OFFICE],
    ]);
  });

  it("ends each leg at the first pass by its stop, not a later one along the same street", () => {
    const between = { lat: 27.7105, lng: 85.31 };
    // Out past A to B and back the same way: A is passed again on the way home.
    const path = [OFFICE, between, A, B, A, between, OFFICE];
    const legs = splitAtStops(path, [A, B]);
    expect(legs[0]).toEqual([OFFICE, between, A]);
    expect(legs[1]).toEqual([A, B]);
    expect(legs[2]).toEqual([B, A, between, OFFICE]);
  });

  it("keeps a leg between two stops at one spot as a line", () => {
    expect(splitAtStops([OFFICE, A, OFFICE], [A, A])).toEqual([[OFFICE, A], [A, A], [A, OFFICE]]);
  });

  it("has no legs without a path", () => {
    expect(splitAtStops([], [A])).toEqual([]);
  });
});
