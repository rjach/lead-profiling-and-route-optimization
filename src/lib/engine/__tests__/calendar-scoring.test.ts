import { describe, expect, it } from "vitest";
import { weekdayKey, workingDays } from "../calendar";
import { scoreLead } from "../scoring";
import { leadAt } from "./helpers";

const iso = (dates: Date[]) => dates.map((date) => date.toISOString().slice(0, 10));

describe("workingDays", () => {
  it("skips the weekend in a week that starts midweek", () => {
    const days = workingDays(new Date("2027-01-07T15:30:00Z"), "WEEK");
    expect(iso(days)).toEqual(["2027-01-07", "2027-01-08", "2027-01-11", "2027-01-12", "2027-01-13"]);
    expect(days.every((day) => day.getUTCHours() === 0)).toBe(true);
  });

  it("starts on Monday when the start date is a Saturday", () => {
    expect(iso(workingDays(new Date("2027-01-09T00:00:00Z"), "WEEK"))[0]).toBe("2027-01-11");
  });

  it("covers a month up to, not including, the same day next month", () => {
    const days = workingDays(new Date("2027-01-04T00:00:00Z"), "MONTH");
    expect(days).toHaveLength(23);
    expect(iso(days).at(-1)).toBe("2027-02-03");
    expect(days.every((day) => !["sat", "sun"].includes(weekdayKey(day)))).toBe(true);
  });

  it("does not spill past a short next month", () => {
    expect(iso(workingDays(new Date("2027-01-31T00:00:00Z"), "MONTH")).at(-1)).toBe("2027-02-26");
  });
});

describe("weekdayKey", () => {
  it("names the UTC weekday", () => {
    expect(weekdayKey(new Date("2027-01-04T00:00:00Z"))).toBe("mon");
    expect(weekdayKey(new Date("2027-01-10T00:00:00Z"))).toBe("sun");
  });
});

describe("scoreLead", () => {
  it("gives full marks to a busy supplier of both product lines with a phone", () => {
    const score = scoreLead(leadAt("a", 0, 0, { categories: ["PACKAGING", "CLEANING"], reviewCount: 38, rating: 4.6 }));
    expect(score).toMatchObject({ points: 10, band: "HIGH", parts: { productFit: 6, demand: 3, contact: 1 } });
    expect(score.reasons).toEqual(["Sells packaging and cleaning supplies", "38 Google reviews, rated 4.6", "Phone number listed"]);
  });

  it("reads product evidence from the name", () => {
    const lead = leadAt("a", 0, 0, { name: "Shambhu Carton Udhog", categories: [] });
    expect(scoreLead(lead).parts.productFit).toBe(3);
    expect(scoreLead({ ...lead, name: "Bagmati Traders" }).parts.productFit).toBe(0);
    expect(scoreLead({ ...lead, name: "Hamro Bags" }).parts.productFit).toBe(3);
  });

  it("puts a pantry shop with no reviews or phone in the LOW band", () => {
    const score = scoreLead(leadAt("a", 0, 0, { categories: ["PANTRY"], phone: null }));
    expect(score).toMatchObject({ points: 0, band: "LOW", reasons: [] });
  });

  it("never uses long dashes in reasons", () => {
    const score = scoreLead(leadAt("a", 0, 0, { reviewCount: 1, rating: 5 }));
    expect(score.reasons.join(" ")).not.toMatch(/[\u2013\u2014]/);
    expect(score.reasons).toContain("1 Google review, rated 5.0");
  });
});
