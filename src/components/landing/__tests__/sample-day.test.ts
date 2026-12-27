import { describe, expect, it } from "vitest";
import { buildSampleDay } from "../sample-day";

describe("landing sample morning", () => {
  it("fits the morning rules with five visits, using the planner's own timing", () => {
    const day = buildSampleDay();
    expect(day.stops).toHaveLength(5);
    expect(day.totals.visits).toBe(5);
    expect(day.totals.returnTime <= day.shiftEnd).toBe(true);
  });
});
