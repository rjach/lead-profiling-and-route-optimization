import { describe, expect, it } from "vitest";

import { DEFAULT_PLAN_RULES, type buildPlan } from "@/lib/engine";
import { leadAt, TEST_OFFICE } from "@/lib/engine/__tests__/helpers";

import { planRemaining, splitForReplan } from "../data/replan";
import { storedDay } from "./helpers";

const TODAY = "2027-01-06";
const MONDAY = "2027-01-04";
const WEDNESDAY = "2027-01-06";
const THURSDAY = "2027-01-07";
const FRIDAY = "2027-01-08";

function week() {
  return [
    storedDay("ann", MONDAY, ["seen:VISITED", "missed:SKIPPED", "unrecorded"]),
    storedDay("bob", MONDAY, ["refused:NOT_INTERESTED"]),
    // Ann is two stops into today, so the rest of her day stays as planned.
    storedDay("ann", WEDNESDAY, ["done-today:VISITED", "shut-today:SKIPPED", "later-today"]),
    storedDay("bob", WEDNESDAY, ["open-1", "open-skipped:SKIPPED"]),
    storedDay("ann", THURSDAY, ["open-2"]),
    storedDay("bob", THURSDAY, []),
  ];
}

describe("splitForReplan", () => {
  const split = splitForReplan(week(), TODAY);

  it("keeps past days and days a rep has started, and rebuilds the rest", () => {
    expect(split.keptDays.map((day) => day.id)).toEqual([`ann-${MONDAY}`, `bob-${MONDAY}`, `ann-${WEDNESDAY}`]);
    expect(split.openDays.map((day) => day.id)).toEqual([`bob-${WEDNESDAY}`, `ann-${THURSDAY}`, `bob-${THURSDAY}`]);
  });

  it("closes leads that were visited, said no, or are still booked on a kept day", () => {
    expect([...split.closedLeadIds].sort()).toEqual(["done-today", "later-today", "refused", "seen", "unrecorded"]);
  });

  it("reopens skipped stops and every stop on a rebuilt day", () => {
    const reopened = ["missed", "shut-today", "open-1", "open-skipped", "open-2"];

    for (const leadId of reopened) expect(split.closedLeadIds.has(leadId)).toBe(false);
    expect(Object.fromEntries(split.openSlots)).toEqual({
      "open-1": `bob|${WEDNESDAY}`,
      "open-skipped": `bob|${WEDNESDAY}`,
      "open-2": `ann|${THURSDAY}`,
    });
  });

  it("treats a day as past by the office date, not by its stops", () => {
    const tomorrow = splitForReplan(week(), THURSDAY);

    expect(tomorrow.openDays.map((day) => day.id)).toEqual([`ann-${THURSDAY}`, `bob-${THURSDAY}`]);
    expect(tomorrow.closedLeadIds.has("open-1")).toBe(true);
    expect(tomorrow.closedLeadIds.has("open-skipped")).toBe(false);
  });
});

describe("planRemaining", () => {
  const leadIds = ["seen", "missed", "unrecorded", "refused", "done-today", "shut-today", "later-today", "open-1", "open-skipped", "open-2", "fresh"];
  const leads = leadIds.map((id, index) => leadAt(id, (index % 4) * 0.3 - 0.4, Math.floor(index / 4) * 0.3 - 0.3));
  const plan = (routeDays = week(), activeRepIds = ["ann", "bob"]) =>
    planRemaining({
      split: splitForReplan(routeDays, TODAY),
      leads,
      activeRepIds,
      office: TEST_OFFICE,
      rules: DEFAULT_PLAN_RULES,
      existingBacklog: [{ leadId: "fresh", reason: "HORIZON_FULL" }],
      timeBudgetMs: 200,
    });

  it("rebuilds only the open days, with every open lead placed once", () => {
    const remaining = plan();
    const placed = remaining.days.flatMap((day) => day.stops.map((stop) => stop.leadId));

    expect(remaining.days.map((day) => day.id).sort()).toEqual([`ann-${THURSDAY}`, `bob-${WEDNESDAY}`, `bob-${THURSDAY}`]);
    expect([...placed].sort()).toEqual(["fresh", "missed", "open-1", "open-2", "open-skipped", "shut-today"]);
    expect(remaining.backlog).toEqual([]);
    expect(remaining.days.flatMap((day) => day.stops).every((stop) => stop.status === "PLANNED" && stop.note === null)).toBe(true);
  });

  it("counts leads that gained a visit apart from visits that moved", () => {
    const remaining = plan();
    const slotOf = (leadId: string) => remaining.days.find((day) => day.stops.some((stop) => stop.leadId === leadId))?.id;
    const before: Record<string, string> = { "open-1": `bob-${WEDNESDAY}`, "open-skipped": `bob-${WEDNESDAY}`, "open-2": `ann-${THURSDAY}` };
    const moved = Object.keys(before).filter((leadId) => slotOf(leadId) !== before[leadId]).length;

    // "fresh" came from the backlog, "missed" and "shut-today" from skipped stops on kept days.
    expect(remaining.added).toBe(3);
    expect(remaining.moved).toBe(moved);
  });

  it("plans a day where only some reps are free apart from the days where all are", () => {
    const calls: { reps: string[]; dates: string[]; leads: number }[] = [];
    const recordingBuild: typeof buildPlan = (input) => {
      calls.push({
        reps: input.reps.map((rep) => rep.id),
        dates: input.dates.map((date) => date.toISOString().slice(0, 10)),
        leads: input.leads.length,
      });
      const [first, ...rest] = input.leads;
      const totals = { visits: 1, points: 5, km: 1, driveMinutes: 5, waitMinutes: 0, returnTime: "09:30" };
      const stop = { leadId: first.id, order: 1, arrive: "09:05", start: "09:05", finish: "09:25", waitMinutes: 0, legKm: 0.5, points: 5 };
      return {
        routeDays: input.dates.flatMap((date, dateIndex) =>
          input.reps.map((rep, repIndex) => ({
            repId: rep.id,
            date,
            stops: dateIndex + repIndex === 0 ? [stop] : [],
            totals: dateIndex + repIndex === 0 ? totals : { ...totals, visits: 0, points: 0, km: 0 },
          })),
        ),
        backlog: rest.map((lead) => ({ leadId: lead.id, reason: "HORIZON_FULL" as const })),
        totals: { visits: 1, points: 5, km: 1, ceilingPoints: 5, baselineVisits: 1, baselinePoints: 5, baselineKm: 1 },
      };
    };

    const remaining = planRemaining({
      split: splitForReplan(week(), TODAY),
      leads,
      activeRepIds: ["ann", "bob"],
      office: TEST_OFFICE,
      rules: DEFAULT_PLAN_RULES,
      existingBacklog: [],
      build: recordingBuild,
    });

    expect(calls).toEqual([
      { reps: ["bob"], dates: [WEDNESDAY], leads: 6 },
      { reps: ["ann", "bob"], dates: [THURSDAY], leads: 5 },
    ]);
    // Two leads were placed, one per run. The other four are left out once each.
    expect(remaining.backlog).toHaveLength(4);
    expect(new Set(remaining.backlog.map((entry) => entry.leadId)).size).toBe(4);
  });

  it("empties the open days of a rep who is no longer active", () => {
    const remaining = plan([...week(), storedDay("ann", FRIDAY, ["open-3"])], ["bob"]);
    const annDays = remaining.days.filter((day) => day.id.startsWith("ann-"));

    expect(annDays.map((day) => day.id).sort()).toEqual([`ann-${THURSDAY}`, `ann-${FRIDAY}`].sort());
    expect(annDays.every((day) => day.stops.length === 0 && day.totals.visits === 0)).toBe(true);
  });
});
