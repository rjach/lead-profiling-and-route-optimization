import { describe, expect, it } from "vitest";

import { buildReport, NO_LINE, rangeStart, readReportRange, UNKNOWN_AREA, type ReportDay, type ReportInput } from "../data/report-logic";

const TODAY = "2027-01-08";
const order = (orderValue: number | null) => ({ outcome: "ORDER_PLACED" as const, orderValue });

function input(days: ReportDay[], overrides: Partial<ReportInput> = {}): ReportInput {
  return {
    range: "30",
    today: TODAY,
    currency: "NPR",
    days,
    repNames: new Map([
      ["ann", "Anita Rai"],
      ["bik", "Bikash Thapa"],
    ]),
    leads: new Map([
      ["a", { area: "North", lines: ["Shoes"] }],
      ["b", { area: "North", lines: ["Shoes", "Bags"] }],
      ["c", { area: "East", lines: [] }],
    ]),
    removedRepName: "Removed rep",
    ...overrides,
  };
}

describe("rangeStart", () => {
  it("counts today as the last day of the range", () => {
    expect(rangeStart("7", TODAY)).toBe("2027-01-02");
    expect(rangeStart("30", "2027-03-01")).toBe("2027-01-31");
    expect(rangeStart("all", TODAY)).toBeNull();
  });

  it("falls back to 30 days for anything else in the URL", () => {
    expect(readReportRange("90")).toBe("90");
    expect(readReportRange("365")).toBe("30");
    expect(readReportRange(undefined)).toBe("30");
  });
});

describe("buildReport", () => {
  const days: ReportDay[] = [
    {
      date: "2027-01-06",
      repId: "ann",
      km: 12.5,
      stops: [
        { leadId: "a", status: "VISITED", sale: order(10000) },
        { leadId: "b", status: "VISITED", sale: { outcome: "SAMPLE_LEFT", orderValue: null } },
        { leadId: "c", status: "NOT_INTERESTED", sale: null },
      ],
    },
    {
      date: "2027-01-07",
      repId: "bik",
      km: 8,
      stops: [
        { leadId: "b", status: "VISITED", sale: order(null) },
        { leadId: "gone", status: "SKIPPED", sale: null },
      ],
    },
    // Nobody recorded anything: the day counts as planned, never as km driven.
    { date: "2027-01-07", repId: "ann", km: 20, stops: [{ leadId: "c", status: "PLANNED", sale: null }] },
    // Today is still going, so its open stop is not "unrecorded" yet. Tomorrow is left out.
    { date: TODAY, repId: "ann", km: 5, stops: [{ leadId: "a", status: "PLANNED", sale: null }] },
    { date: "2027-01-09", repId: "ann", km: 5, stops: [{ leadId: "a", status: "VISITED", sale: order(999) }] },
  ];

  it("totals visits, results and km for the days that have come", () => {
    const { totals, from, to } = buildReport(input(days));
    expect(totals).toMatchObject({
      planned: 7,
      done: 4,
      skipped: 1,
      unrecorded: 1,
      samples: 1,
      orders: 2,
      orderValue: 10000,
      conversion: 0.5,
      km: 20.5,
      kmPerOrder: 10.3,
    });
    expect([from, to]).toEqual(["2026-12-10", TODAY]);
  });

  it("splits by rep with their own km, and names a removed rep", () => {
    const report = buildReport(input(days, { repNames: new Map([["ann", "Anita Rai"]]) }));
    expect(report.byRep.map(({ label, done, orders, km }) => [label, done, orders, km])).toEqual([
      ["Anita Rai", 3, 1, 12.5],
      ["Removed rep", 1, 1, 8],
    ]);
  });

  it("counts a lead once per product line, and groups unknown leads and lines", () => {
    const report = buildReport(input(days));
    const line = (label: string) => report.byLine.find((row) => row.label === label);
    expect(line("Shoes")).toMatchObject({ planned: 4, done: 3, orders: 2 });
    expect(line("Bags")).toMatchObject({ planned: 2, done: 2, orders: 1 });
    expect(line(NO_LINE)).toMatchObject({ planned: 3 });
    expect(report.byArea.map((row) => row.label)).toEqual(["North", "East", UNKNOWN_AREA]);
    expect(report.byArea[0].km).toBeNull();
  });

  it("gives one point per working day, oldest first, empty days included", () => {
    const withEmptyDay = [...days, { date: "2027-01-05", repId: "ann", km: 0, stops: [] }];
    expect(buildReport(input(withEmptyDay)).daily).toEqual([
      { date: "2027-01-05", planned: 0, done: 0, orders: 0 },
      { date: "2027-01-06", planned: 3, done: 3, orders: 1 },
      { date: "2027-01-07", planned: 3, done: 1, orders: 1 },
      { date: TODAY, planned: 1, done: 0, orders: 0 },
    ]);
  });

  it("leaves out days before the range", () => {
    // 7 to 13 January: the 6th drops out.
    const report = buildReport(input(days, { range: "7", today: "2027-01-13" }));
    expect(report.totals.planned).toBe(5);
  });

  it("reports nothing without visits, with no conversion and no km per order", () => {
    const report = buildReport(input([], { range: "all" }));
    expect(report.totals).toMatchObject({ planned: 0, conversion: null, kmPerOrder: null });
    expect(report.from).toBeNull();
  });
});
