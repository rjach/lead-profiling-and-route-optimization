import { beforeAll, describe, expect, it } from "vitest";
import { buildBaselinePlan } from "../baseline";
import { workingDays } from "../calendar";
import { ceilingPoints } from "../ceiling";
import { buildPlan } from "../planner";
import { repCountCurve } from "../rep-curve";
import { DEFAULT_PLAN_RULES } from "../rules";
import { withScore } from "../scoring";
import type { PlanInput, PlanResult } from "../types";
import { assertPlanIsValid, hoursEveryDay, leadAt, syntheticLeads, TEST_OFFICE } from "./helpers";

const START = new Date("2027-01-04T00:00:00Z");
const REPS = [{ id: "rep-a" }, { id: "rep-b" }, { id: "rep-c" }];
// The round cap, not the clock, must end the search for runs to be comparable.
const REPEATABLE = { maxIterations: 300, timeBudgetMs: 60_000 };

const monthInput: PlanInput = {
  leads: syntheticLeads(150, 7),
  reps: REPS,
  dates: workingDays(START, "MONTH"),
  office: TEST_OFFICE,
  rules: DEFAULT_PLAN_RULES,
  ...REPEATABLE,
};

describe("buildPlan on 150 leads, 3 reps, a month", () => {
  let plan: PlanResult;
  beforeAll(() => {
    plan = buildPlan(monthInput);
  });

  it("obeys shift end, max stops, opening hours and never repeats a lead", () => {
    assertPlanIsValid(plan, monthInput);
    expect(plan.totals.visits).toBeGreaterThan(0);
  });

  it("gives the same plan for the same seed", () => {
    expect(buildPlan(monthInput)).toEqual(plan);
  });

  it("scores at least as many points as the baseline", () => {
    const baseline = buildBaselinePlan(monthInput);
    assertPlanIsValid(baseline, monthInput);
    expect(plan.totals.baselinePoints).toBe(baseline.totals.points);
    expect(plan.totals.baselineVisits).toBe(baseline.totals.visits);
    expect(plan.totals.points).toBeGreaterThanOrEqual(baseline.totals.points);
  });
});

describe("buildPlan under pressure", () => {
  const weekInput: PlanInput = { ...monthInput, reps: [REPS[0]], dates: workingDays(START, "WEEK") };

  it("stays valid and beats the baseline when slots are scarce", () => {
    const plan = buildPlan(weekInput);
    assertPlanIsValid(plan, weekInput);
    expect(plan.totals.points).toBeGreaterThanOrEqual(plan.totals.baselinePoints);
    expect(plan.backlog.some((entry) => entry.reason === "HORIZON_FULL")).toBe(true);
  });

  it("stays valid on a full day of 12 stops", () => {
    const fullDay = { ...weekInput, reps: REPS, rules: { ...DEFAULT_PLAN_RULES, shiftEnd: "17:00", maxStopsPerDay: 12 } };
    const plan = buildPlan(fullDay);
    assertPlanIsValid(plan, fullDay);
    expect(plan.routeDays.some((day) => day.stops.length > 7)).toBe(true);
  });

  it("explains leads that can never be visited", () => {
    const leads = [
      leadAt("ok", 1, 1),
      leadAt("far", 10, 10),
      leadAt("shut", 1, 0, { openingHours: hoursEveryDay("14:00", "18:00") }),
      leadAt("low", 1, 0, { categories: ["PANTRY"], phone: null }),
    ];
    const plan = buildPlan({ ...weekInput, leads });
    expect(plan.backlog).toEqual([
      { leadId: "far", reason: "TOO_FAR" },
      { leadId: "shut", reason: "HOURS_DO_NOT_FIT" },
    ]);
    expect(plan.totals.visits).toBe(1);
  });

  it("returns an empty route day for every date when there is nothing to visit", () => {
    const plan = buildPlan({ ...weekInput, leads: [] });
    expect(plan.routeDays).toHaveLength(5);
    expect(plan.routeDays[0]).toMatchObject({ repId: "rep-a", stops: [], totals: { visits: 0, km: 0, returnTime: "09:00" } });
  });
});

describe("ceilingPoints", () => {
  it("sums the strongest leads that fill every slot", () => {
    const leads = [1, 2, 3].map((reviews) => withScore(leadAt(`l${reviews}`, 1, 0, { reviewCount: reviews * 10 })));
    const rules = { ...DEFAULT_PLAN_RULES, maxStopsPerDay: 1 };
    const [first, second] = leads.map((lead) => lead.score.points).sort((a, b) => b - a);
    expect(ceilingPoints(leads, 1, 2, rules)).toBe(first + second);
  });
});

describe("repCountCurve", () => {
  it("never loses points when a rep is added", () => {
    const curve = repCountCurve({ ...monthInput, dates: workingDays(START, "WEEK"), maxReps: 3, timeBudgetMsPerRun: 200 });
    expect(curve.map((point) => point.reps)).toEqual([1, 2, 3]);
    expect(curve[1].points).toBeGreaterThanOrEqual(curve[0].points);
    expect(curve[2].points).toBeGreaterThanOrEqual(curve[1].points);
    expect(curve[2].coveragePercent).toBeLessThanOrEqual(100);
  });
});
