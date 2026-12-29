import { describe, expect, it } from "vitest";

import { pageItems, slicePage } from "../pagination";

describe("slicePage", () => {
  it("gives the rows of a page", () => {
    expect(slicePage(213, 2, 50)).toEqual({ page: 2, pageCount: 5, start: 50, end: 100 });
  });

  it("ends the last page at the last row", () => {
    expect(slicePage(213, 5, 50)).toEqual({ page: 5, pageCount: 5, start: 200, end: 213 });
  });

  it("shows the last page for a page past the end", () => {
    expect(slicePage(30, 9, 25).page).toBe(2);
  });

  it("has one empty page when there are no rows", () => {
    expect(slicePage(0, 3, 25)).toEqual({ page: 1, pageCount: 1, start: 0, end: 0 });
  });
});

describe("pageItems", () => {
  it("shows every page when there are seven or fewer", () => {
    expect(pageItems(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it("keeps the ends and the pages around the current one", () => {
    expect(pageItems(10, 20)).toEqual([1, "gap", 9, 10, 11, "gap", 20]);
  });

  it("keeps seven items near either end", () => {
    expect(pageItems(2, 20)).toEqual([1, 2, 3, 4, 5, "gap", 20]);
    expect(pageItems(19, 20)).toEqual([1, "gap", 16, 17, 18, 19, 20]);
  });
});
