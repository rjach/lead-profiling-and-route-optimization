import { describe, expect, it } from "vitest";
import { routeOnMeasuredTravel } from "../route";
import { DEFAULT_PLAN_RULES } from "../rules";
import { withScore } from "../scoring";
import { leadAt, TEST_OFFICE } from "./helpers";

const MONDAY = new Date("2027-01-04T00:00:00Z");

/** Builds a square table where every pair is far apart except the listed short hops. */
function tableWith(size: number, shortHops: [number, number][], far = 10) {
  const km = Array.from({ length: size }, (_, from) => Array.from({ length: size }, (_, to) => (from === to ? 0 : far)));
  for (const [from, to] of shortHops) {
    km[from][to] = 1;
    km[to][from] = 1;
  }
  return { km, minutes: km.map((row) => row.map((cell) => cell * 3)) };
}

describe("routeOnMeasuredTravel", () => {
  // Three leads in a line east of the office: on the grid the order is a, b, c.
  const leads = [leadAt("a", 1, 0), leadAt("b", 2, 0), leadAt("c", 3, 0)].map(withScore);

  it("orders stops by the measured travel, not the straight-line grid", () => {
    // Roads make c the nearest stop, then a, then b, then back to the office.
    const travel = tableWith(4, [
      [0, 3],
      [3, 1],
      [1, 2],
      [2, 0],
    ]);
    const route = routeOnMeasuredTravel({ leads, date: MONDAY, office: TEST_OFFICE, rules: DEFAULT_PLAN_RULES, travel });
    const order = route?.stops.map((stop) => stop.leadId).join(",");
    // The loop is the same length either way round.
    expect(["c,a,b", "b,a,c"]).toContain(order);
    expect(route?.totals.km).toBeCloseTo(4, 5);
  });

  it("times the legs with the measured minutes", () => {
    const travel = tableWith(4, [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
    ]);
    const route = routeOnMeasuredTravel({ leads, date: MONDAY, office: TEST_OFFICE, rules: DEFAULT_PLAN_RULES, travel });
    expect(route?.totals.driveMinutes).toBe(12);
  });

  it("refuses a table that does not match the leads", () => {
    const travel = tableWith(3, []);
    expect(() =>
      routeOnMeasuredTravel({ leads, date: MONDAY, office: TEST_OFFICE, rules: DEFAULT_PLAN_RULES, travel }),
    ).toThrow();
  });
});
