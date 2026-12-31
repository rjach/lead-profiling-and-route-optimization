import { describe, expect, it } from "vitest";

import { describeSale } from "../outcomes";
import { parseOrderValue } from "../sale-result";

describe("parseOrderValue", () => {
  it("reads amounts typed with separators or paisa", () => {
    expect(parseOrderValue("12,500")).toEqual({ value: 12500 });
    expect(parseOrderValue(" 12 500.50 ")).toEqual({ value: 12500.5 });
  });

  it("reads an empty field as no value", () => {
    expect(parseOrderValue("  ")).toEqual({ value: null });
  });

  it("rejects text, zero and amounts past the cap", () => {
    for (const text of ["12k", "0", "-40", "1.234", "100000001"]) {
      expect(parseOrderValue(text)).toHaveProperty("error");
    }
  });
});

describe("describeSale", () => {
  const recordedAt = "2027-01-04T06:30:00.000Z";

  it("names the outcome, the value and who the rep spoke to", () => {
    expect(describeSale({ outcome: "ORDER_PLACED", orderValue: 12500, contactName: "Ram Shrestha", recordedAt })).toBe(
      "Order placed, NPR\u00a012,500, with Ram Shrestha",
    );
  });

  it("leaves out what was not recorded", () => {
    expect(describeSale({ outcome: "SAMPLE_LEFT", orderValue: null, contactName: null, recordedAt })).toBe("Sample left");
  });
});
