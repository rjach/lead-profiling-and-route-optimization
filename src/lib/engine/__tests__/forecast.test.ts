import { describe, expect, it } from "vitest";
import { workingDays } from "../calendar";
import { forecastPlan } from "../forecast";
import { DEFAULT_PLAN_RULES } from "../rules";
import { leadAt, syntheticLeads, TEST_OFFICE } from "./helpers";

const START = new Date("2027-01-04T00:00:00Z");
const REPEATABLE = { maxIterations: 200, timeBudgetMs: 60_000 };
const week = workingDays(START, "WEEK");

describe("forecastPlan", () => {
  it("says how long a team needs when a week is not enough", () => {
    const leads = syntheticLeads(150, 7);
    const forecast = forecastPlan({ leads, reps: [{ id: "a" }, { id: "b" }], dates: week, office: TEST_OFFICE, rules: DEFAULT_PLAN_RULES, ...REPEATABLE });

    expect(forecast.dayCount).toBe(5);
    expect(forecast.repCount).toBe(2);
    expect(forecast.visits).toBeGreaterThan(0);
    expect(forecast.coveragePercent).toBeLessThan(100);
    expect(forecast.finishesOn).toBeNull();
    // At the week's pace the rest takes longer than the week itself.
    expect(forecast.workingDaysToCoverAll).toBeGreaterThan(forecast.dayCount);
    expect(forecast.perRep.map((rep) => rep.repId)).toEqual(["a", "b"]);
    expect(forecast.perRep.reduce((total, rep) => total + rep.visits, 0)).toBe(forecast.visits);
    expect(forecast.hoursPerRep).toBeGreaterThan(0);
  });

  it("names the day the work is done when the plan covers every lead", () => {
    const leads = [leadAt("near-1", 0.3, 0.2), leadAt("near-2", -0.2, 0.4)];
    const forecast = forecastPlan({ leads, reps: [{ id: "a" }], dates: week, office: TEST_OFFICE, rules: DEFAULT_PLAN_RULES, ...REPEATABLE });

    expect(forecast.coveragePercent).toBe(100);
    expect(forecast.finishesOn).not.toBeNull();
    expect(forecast.workingDaysToCoverAll).toBe(1);
  });

  it("answers zero days when there is nothing worth visiting", () => {
    const forecast = forecastPlan({ leads: [], reps: [{ id: "a" }], dates: week, office: TEST_OFFICE, rules: DEFAULT_PLAN_RULES, ...REPEATABLE });
    expect(forecast.eligibleLeads).toBe(0);
    expect(forecast.workingDaysToCoverAll).toBe(0);
  });
});
