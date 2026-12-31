import { describe, expect, it } from "vitest";

import { REP_COLORS } from "@/components/ui/rep-colors";
import { FULL_DAY_PLAN_RULES, MORNING_PLAN_RULES } from "@/lib/config";
import { workingDays } from "@/lib/engine";

import {
  defaultPlanName,
  parseCreatePlan,
  planNameSchema,
  setStopStatusSchema,
  shiftOf,
} from "../data/plan-logic";
import { repInputSchema } from "../data/reps";
import { failFromZod } from "../result";

const TODAY = "2026-12-26";
const REP_ID = "bbbbbbbbbbbbbbbbbbbbbbbb";
const validPlan = { startDate: "2026-12-28", horizon: "WEEK", repIds: [REP_ID], shift: "MORNING" };

describe("repInputSchema", () => {
  it("trims the name, lowercases the colour and stores an empty phone as none", () => {
    const parsed = repInputSchema.parse({ name: "  Sita Gurung ", phone: "  ", color: REP_COLORS[2].hex.toUpperCase() });

    expect(parsed).toEqual({ name: "Sita Gurung", phone: null, color: REP_COLORS[2].hex });
  });

  it("accepts loosely written phone numbers", () => {
    for (const phone of ["9801234567", "+977 980-1234567", "(01) 555 0100"]) {
      expect(repInputSchema.safeParse({ name: "Sita", phone, color: REP_COLORS[0].hex }).success).toBe(true);
    }
  });

  it("keys each problem by its field", () => {
    const parsed = repInputSchema.safeParse({ name: "S", phone: "call me", color: "#123456" });

    expect(parsed.success).toBe(false);
    if (parsed.success) return;
    const failure = failFromZod(parsed.error);
    expect(failure.reason).toBe("invalid");
    expect(Object.keys(failure.fieldErrors ?? {}).sort()).toEqual(["color", "name", "phone"]);
  });

  it("rejects a name longer than 60 characters", () => {
    const parsed = repInputSchema.safeParse({ name: "x".repeat(61), color: REP_COLORS[0].hex });

    expect(parsed.success).toBe(false);
  });
});

describe("parseCreatePlan", () => {
  it("parses a valid form and drops repeated reps", () => {
    const parsed = parseCreatePlan({ ...validPlan, name: "  ", repIds: [REP_ID, REP_ID] }, TODAY);

    expect(parsed).toEqual({
      ok: true,
      data: { name: undefined, startDate: new Date("2026-12-28T00:00:00.000Z"), horizon: "WEEK", dayCount: null, repIds: [REP_ID], shift: "MORNING", travelMode: "drive" },
    });
  });

  it("asks for at least one rep", () => {
    const parsed = parseCreatePlan({ ...validPlan, repIds: [] }, TODAY);

    expect(parsed).toMatchObject({ ok: false, fieldErrors: { repIds: expect.any(String) } });
  });

  it("allows a start date a year away and rejects one day more", () => {
    expect(parseCreatePlan({ ...validPlan, startDate: "2027-12-26" }, TODAY).ok).toBe(true);
    expect(parseCreatePlan({ ...validPlan, startDate: "2027-12-27" }, TODAY)).toMatchObject({
      ok: false,
      fieldErrors: { startDate: "Pick a start date within the next year." },
    });
  });

  it("rejects a day that does not exist, an unknown horizon and an unknown shift", () => {
    const parsed = parseCreatePlan({ ...validPlan, startDate: "2027-02-30", horizon: "YEAR", shift: "NIGHT" }, TODAY);

    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(Object.keys(parsed.fieldErrors ?? {}).sort()).toEqual(["horizon", "shift", "startDate"]);
  });

  it("writes errors without dashes or codes", () => {
    const parsed = parseCreatePlan({}, TODAY);

    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    for (const message of [parsed.error, ...Object.values(parsed.fieldErrors ?? {})]) {
      expect(message).not.toMatch(/[–—]|invalid_|expected/i);
    }
  });
});

describe("defaultPlanName", () => {
  const start = new Date("2026-12-28T00:00:00.000Z");

  it("names a week after its first day", () => {
    expect(defaultPlanName("WEEK", workingDays(start, "WEEK"))).toBe("Week of 28 Dec");
  });

  it("names a month after the month most of its days fall in", () => {
    expect(defaultPlanName("MONTH", workingDays(start, "MONTH"))).toBe("January 2027");
    expect(defaultPlanName("MONTH", workingDays(new Date("2027-03-01T00:00:00.000Z"), "MONTH"))).toBe("March 2027");
  });

  it("names a custom length after its first and last days", () => {
    expect(defaultPlanName("CUSTOM", workingDays(start, "CUSTOM", 10))).toBe("28 Dec to 8 Jan");
    expect(defaultPlanName("CUSTOM", workingDays(start, "CUSTOM", 1))).toBe("28 Dec");
  });
});

describe("custom plan length", () => {
  it("needs a working-day count from 1 to 30, and drops it for the fixed lengths", () => {
    expect(parseCreatePlan({ ...validPlan, horizon: "CUSTOM", dayCount: 12 }, TODAY)).toMatchObject({ ok: true, data: { dayCount: 12 } });
    expect(parseCreatePlan({ ...validPlan, horizon: "CUSTOM", dayCount: "12" }, TODAY)).toMatchObject({ ok: true, data: { dayCount: 12 } });
    expect(parseCreatePlan({ ...validPlan, horizon: "CUSTOM" }, TODAY)).toMatchObject({ ok: false, fieldErrors: { dayCount: expect.any(String) } });
    // The form sends null for the fixed lengths.
    expect(parseCreatePlan({ ...validPlan, horizon: "WEEK", dayCount: null }, TODAY)).toMatchObject({ ok: true, data: { dayCount: null } });
    expect(parseCreatePlan({ ...validPlan, horizon: "CUSTOM", dayCount: null }, TODAY)).toMatchObject({ ok: false, fieldErrors: { dayCount: expect.any(String) } });
    expect(parseCreatePlan({ ...validPlan, horizon: "CUSTOM", dayCount: 31 }, TODAY)).toMatchObject({ ok: false, fieldErrors: { dayCount: expect.any(String) } });
    expect(parseCreatePlan({ ...validPlan, horizon: "CUSTOM", dayCount: 2.5 }, TODAY)).toMatchObject({ ok: false });
    expect(parseCreatePlan({ ...validPlan, horizon: "WEEK", dayCount: 12 }, TODAY)).toMatchObject({ ok: true, data: { dayCount: null } });
  });
});

describe("plan rules", () => {
  it("recognises the two shifts and nothing else", () => {
    expect(shiftOf(MORNING_PLAN_RULES)).toBe("MORNING");
    expect(shiftOf(FULL_DAY_PLAN_RULES)).toBe("FULL_DAY");
    expect(shiftOf({ ...MORNING_PLAN_RULES, visitMinutes: 45 })).toBeNull();
  });

  it("makes a full day end at 17:00 with twelve stops", () => {
    expect(FULL_DAY_PLAN_RULES).toMatchObject({ shiftStart: "09:00", shiftEnd: "17:00", maxStopsPerDay: 12 });
  });
});

describe("planNameSchema and setStopStatusSchema", () => {
  it("trims a plan name and rejects an empty or very long one", () => {
    expect(planNameSchema.parse("  Valley week ")).toBe("Valley week");
    expect(planNameSchema.safeParse("   ").success).toBe(false);
    expect(planNameSchema.safeParse("x".repeat(81)).success).toBe(false);
  });

  it("tells a missing note from a cleared one", () => {
    const stop = { routeDayId: REP_ID, leadId: REP_ID, status: "VISITED" };

    expect(setStopStatusSchema.parse(stop).note).toBeUndefined();
    expect(setStopStatusSchema.parse({ ...stop, note: " " }).note).toBeNull();
    expect(setStopStatusSchema.parse({ ...stop, note: " Wants a quote " }).note).toBe("Wants a quote");
    expect(setStopStatusSchema.safeParse({ ...stop, status: "MAYBE" }).success).toBe(false);
  });
});
