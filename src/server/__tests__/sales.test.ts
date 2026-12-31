import { describe, expect, it } from "vitest";

import { nextSale, setStopStatusSchema, toSaleView } from "../data/plan-logic";

const NOW = new Date("2027-01-04T06:30:00.000Z");
const EARLIER = new Date("2027-01-04T05:00:00.000Z");
const stored = { outcome: "INTERESTED" as const, orderValue: null, contactName: "Ram Shrestha", recordedAt: EARLIER };

const parse = (sale: unknown) =>
  setStopStatusSchema.safeParse({ routeDayId: "a", leadId: "b", status: "VISITED", sale });

describe("nextSale", () => {
  it("keeps the stored sale when none is sent", () => {
    expect(nextSale("VISITED", undefined, stored, NOW)).toBe(stored);
  });

  it("clears the sale when null is sent", () => {
    expect(nextSale("VISITED", null, stored, NOW)).toBeNull();
  });

  it("drops the sale when the stop is no longer visited", () => {
    for (const status of ["PLANNED", "SKIPPED", "NOT_INTERESTED"] as const) {
      expect(nextSale(status, { outcome: "ORDER_PLACED", orderValue: 5000 }, stored, NOW)).toBeNull();
    }
  });

  it("keeps an order value only on an order, and stamps the time", () => {
    expect(nextSale("VISITED", { outcome: "SAMPLE_LEFT", orderValue: 900, contactName: "Gita" }, null, NOW)).toEqual({
      outcome: "SAMPLE_LEFT",
      orderValue: null,
      contactName: "Gita",
      recordedAt: NOW,
    });
    expect(nextSale("VISITED", { outcome: "ORDER_PLACED", orderValue: 12500 }, null, NOW)).toEqual({
      outcome: "ORDER_PLACED",
      orderValue: 12500,
      contactName: null,
      recordedAt: NOW,
    });
  });
});

describe("sale validation", () => {
  it("accepts an order without a value, and stores an empty name as none", () => {
    const result = parse({ outcome: "ORDER_PLACED", contactName: "   " });
    expect(result.success && result.data.sale).toEqual({ outcome: "ORDER_PLACED", contactName: null });
  });

  it("rejects a value of zero or less, and an unknown outcome", () => {
    expect(parse({ outcome: "ORDER_PLACED", orderValue: 0 }).success).toBe(false);
    expect(parse({ outcome: "ORDER_PLACED", orderValue: -50 }).success).toBe(false);
    expect(parse({ outcome: "MAYBE" }).success).toBe(false);
  });

  it("rejects a name that is too long", () => {
    expect(parse({ outcome: "INTERESTED", contactName: "x".repeat(81) }).success).toBe(false);
  });
});

describe("toSaleView", () => {
  it("reads a stored sale with an ISO time, and none as null", () => {
    expect(toSaleView(stored)).toEqual({ ...stored, recordedAt: EARLIER.toISOString() });
    expect(toSaleView(null)).toBeNull();
  });
});
