import { describe, expect, it } from "vitest";
import { createRouteContext } from "../context";
import { bestOrder, timeRoute, travelKm } from "../route";
import { DEFAULT_PLAN_RULES } from "../rules";
import { withScore } from "../scoring";
import type { EngineLead } from "../types";
import { hoursEveryDay, leadAt, TEST_OFFICE } from "./helpers";

const MONDAY = new Date("2027-01-04T00:00:00Z");
const FULL_DAY_RULES = { ...DEFAULT_PLAN_RULES, shiftEnd: "17:00", maxStopsPerDay: 12 };

function contextFor(leads: EngineLead[], rules = DEFAULT_PLAN_RULES) {
  const scored = leads.map(withScore);
  return { scored, ctx: createRouteContext({ leads: scored, office: TEST_OFFICE, rules }) };
}

describe("travelKm", () => {
  it("adds the east-west and north-south distances", () => {
    expect(travelKm({ eastKm: 0, northKm: 0 }, { eastKm: 2, northKm: -1 })).toBe(3);
  });
});

describe("timeRoute", () => {
  it("times one stop 2 km east and 1 km north at 5 minutes per km", () => {
    const { scored, ctx } = contextFor([leadAt("a", 2, 1)]);
    const route = timeRoute(scored, MONDAY, ctx);
    expect(route?.stops[0]).toMatchObject({ leadId: "a", order: 1, arrive: "09:15", start: "09:15", finish: "09:35", waitMinutes: 0 });
    expect(route?.stops[0].legKm).toBeCloseTo(3, 2);
    expect(route?.totals).toMatchObject({ visits: 1, driveMinutes: 30, waitMinutes: 0, returnTime: "09:50" });
    expect(route?.totals.km).toBeCloseTo(6, 2);
  });

  it("waits when the rep arrives before opening", () => {
    const { scored, ctx } = contextFor([leadAt("a", 2, 1, { openingHours: hoursEveryDay("10:00", "18:00") })]);
    const route = timeRoute(scored, MONDAY, ctx);
    expect(route?.stops[0]).toMatchObject({ arrive: "09:15", start: "10:00", finish: "10:20", waitMinutes: 45 });
    expect(route?.totals).toMatchObject({ waitMinutes: 45, returnTime: "10:35" });
  });

  it("rejects a stop that closes before the visit can finish", () => {
    const { scored, ctx } = contextFor([leadAt("a", 2, 1, { openingHours: hoursEveryDay("08:00", "09:30") })]);
    expect(timeRoute(scored, MONDAY, ctx)).toBeNull();
  });

  it("rejects a stop on a day it is closed", () => {
    const hours = { ...hoursEveryDay("08:00", "18:00"), mon: null };
    const { scored, ctx } = contextFor([leadAt("a", 2, 1, { openingHours: hours })]);
    expect(timeRoute(scored, MONDAY, ctx)).toBeNull();
    expect(timeRoute(scored, new Date("2027-01-05T00:00:00Z"), ctx)).not.toBeNull();
  });

  it("rejects a route that returns after the shift ends", () => {
    const { scored, ctx } = contextFor([leadAt("a", 9, 8)]);
    expect(timeRoute(scored, MONDAY, ctx)).toBeNull();
  });

  it("rejects more stops than the daily maximum", () => {
    const leads = Array.from({ length: 6 }, (_, index) => leadAt(`l${index}`, 0.1 * index, 0));
    const { scored, ctx } = contextFor(leads);
    expect(timeRoute(scored, MONDAY, ctx)).toBeNull();
  });
});

describe("bestOrder", () => {
  it("finds the shortest order by trying every ordering", () => {
    const { scored, ctx } = contextFor([leadAt("far", 3, 0), leadAt("near", 1, 0), leadAt("mid", 2, 0)]);
    const order = bestOrder(scored, MONDAY, ctx);
    expect(timeRoute(order ?? [], MONDAY, ctx)?.totals.km).toBeCloseTo(6, 2);
  });

  it("visits a lead that closes early first, even when that is longer", () => {
    const closesEarly = leadAt("early", 3, 0, { openingHours: hoursEveryDay("08:00", "09:40") });
    const { scored, ctx } = contextFor([leadAt("near", 1, 0), closesEarly]);
    expect(bestOrder(scored, MONDAY, ctx)?.map((lead) => lead.id)).toEqual(["early", "near"]);
  });

  it("returns null when no ordering is feasible", () => {
    const { scored, ctx } = contextFor([leadAt("a", 9, 8), leadAt("b", 1, 0)]);
    expect(bestOrder(scored, MONDAY, ctx)).toBeNull();
  });

  it("untangles a long route with insertion and 2-opt", () => {
    const zigzag = [0, 5, 1, 6, 2, 7, 3, 8, 4, 9].map((step) => leadAt(`l${step}`, 0.3 * (step + 1), step % 2));
    const { scored, ctx } = contextFor(zigzag, FULL_DAY_RULES);
    const given = timeRoute(scored, MONDAY, ctx);
    const improved = timeRoute(bestOrder(scored, MONDAY, ctx) ?? [], MONDAY, ctx);
    expect(improved?.stops).toHaveLength(10);
    expect(improved?.totals.km).toBeLessThan(given?.totals.km ?? 0);
  });
});
