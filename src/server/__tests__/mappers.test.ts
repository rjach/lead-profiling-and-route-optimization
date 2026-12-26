import { describe, expect, it } from "vitest";

import {
  byPointsThenDistance,
  countProgress,
  REMOVED_REP_NAME,
  roundKm,
  summariseLeads,
  toLeadView,
  toPlanRep,
  toRepView,
} from "../data/mappers";
import { fromDay, isObjectId, officeToday, toDay } from "../dates";
import { storedLead, storedRep, TEST_OFFICE } from "./helpers";

describe("toLeadView", () => {
  it("adds the score and the position relative to the office", () => {
    const view = toLeadView(storedLead({ lat: 27.71, lng: 85.29 }), TEST_OFFICE);

    expect(view.score.band).toBe("HIGH");
    expect(view.score.points).toBe(3 + 2 + 1);
    expect(view.northKm).toBeCloseTo(1.11, 2);
    expect(view.eastKm).toBeCloseTo(-0.99, 2);
    expect(view.gridKm).toBeCloseTo(2.1, 1);
    expect(view.distanceKm).toBeCloseTo(Math.hypot(1.11, 0.99), 1);
    expect(view.createdAt).toBe("2026-12-01T03:15:00.000Z");
  });

  it("returns plain data that survives JSON unchanged", () => {
    const view = toLeadView(storedLead({ lng: 85.3 - 1e-9 }), TEST_OFFICE);

    expect(JSON.parse(JSON.stringify(view))).toEqual(view);
    expect(Object.is(view.eastKm, -0)).toBe(false);
  });
});

describe("lead lists", () => {
  const near = toLeadView(storedLead({ id: "near", lat: 27.701 }), TEST_OFFICE);
  const far = toLeadView(storedLead({ id: "far", lat: 27.72 }), TEST_OFFICE);
  const weak = toLeadView(storedLead({ id: "weak", name: "Corner Shop", categories: ["PANTRY"], phone: null, reviewCount: 0 }), TEST_OFFICE);

  it("sorts by points, then by distance", () => {
    const sorted = [weak, far, near].sort(byPointsThenDistance);

    expect(sorted.map((lead) => lead.id)).toEqual(["near", "far", "weak"]);
  });

  it("counts bands, phones and known hours", () => {
    expect(summariseLeads([near, far, weak])).toEqual({
      total: 3,
      high: 2,
      medium: 0,
      low: 1,
      withPhone: 2,
      withHours: 0,
    });
  });
});

describe("reps", () => {
  it("counts planned and visited stops", () => {
    const view = toRepView(storedRep(), ["PLANNED", "VISITED", "VISITED", "SKIPPED", "NOT_INTERESTED"]);

    expect(view).toMatchObject({ plannedVisits: 1, doneVisits: 2, createdAt: "2026-12-02T04:00:00.000Z" });
  });

  it("shows a deleted rep as a neutral placeholder", () => {
    const removed = toPlanRep("cccccccccccccccccccccccc", undefined);

    expect(removed).toMatchObject({ id: "cccccccccccccccccccccccc", name: REMOVED_REP_NAME, active: false });
    expect(toPlanRep("x", storedRep()).name).toBe("Sita Gurung");
  });
});

describe("countProgress", () => {
  it("counts every status", () => {
    expect(countProgress(["PLANNED", "PLANNED", "SKIPPED", "NOT_INTERESTED"])).toEqual({
      planned: 2,
      visited: 0,
      skipped: 1,
      notInterested: 1,
    });
  });
});

describe("dates", () => {
  it("round-trips a day and rejects days that do not exist", () => {
    expect(toDay(fromDay("2027-01-31") as Date)).toBe("2027-01-31");
    expect(fromDay("2027-02-30")).toBeNull();
    expect(fromDay("28/12/2026")).toBeNull();
  });

  it("reads today on the office clock, which is ahead of UTC", () => {
    // 19:00 UTC is 00:45 the next day in Kathmandu.
    expect(officeToday(new Date("2026-12-27T19:00:00.000Z"))).toBe("2026-12-28");
    expect(officeToday(new Date("2026-12-27T18:00:00.000Z"))).toBe("2026-12-27");
  });

  it("recognises database ids", () => {
    expect(isObjectId("6b2f9685d2fc98ecf8ff6910")).toBe(true);
    expect(isObjectId("not-an-id")).toBe(false);
    expect(isObjectId(undefined)).toBe(false);
  });

  it("rounds km to two decimals", () => {
    expect(roundKm(1.23456)).toBe(1.23);
  });
});
