import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  journey: { findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn(), create: vi.fn() },
  salesRep: { count: vi.fn() },
  routeDay: { findFirst: vi.fn() },
  lead: { findMany: vi.fn() },
}));
vi.mock("@/lib/db", () => ({ db }));

import { endJourney, recordJourneyPoints, startJourney } from "../data/journeys";
import { loadJourneyPath, parseOsrmLegs } from "../data/road-path";
import { officeToday } from "../dates";
import { storedStop, TEST_WORKSPACE } from "./helpers";

const repId = "b".repeat(24);
const otherRep = "e".repeat(24);
const journeyId = "f".repeat(24);
const rep = { role: "REP" as const, repId, workspaceId: TEST_WORKSPACE };
const here = { lat: 27.7, lng: 85.32 };

function record(overrides: Record<string, unknown> = {}) {
  const now = new Date();
  return {
    id: journeyId,
    repId,
    date: new Date(`${officeToday()}T00:00:00.000Z`),
    status: "ACTIVE",
    startedAt: now,
    endedAt: null,
    lastSeenAt: now,
    lastPoint: here,
    segment: 1,
    trail: [
      { ...here, at: now, segment: 1 },
      { lat: 27.701, lng: 85.321, at: now, segment: 1 },
      { lat: 27.71, lng: 85.33, at: now, segment: 2 },
    ],
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  db.salesRep.count.mockResolvedValue(1);
});

describe("starting a journey", () => {
  it("creates today's journey from where the rep is", async () => {
    db.journey.findUnique.mockResolvedValue(null);
    db.journey.create.mockResolvedValue(record({ trail: [] }));
    const result = await startJourney({ repId, date: officeToday(), point: here }, rep);
    expect(result).toMatchObject({ ok: true, data: { status: "ACTIVE", lastPoint: here } });
    expect(db.journey.create.mock.calls[0][0].data).toMatchObject({ workspaceId: TEST_WORKSPACE, repId, lastPoint: here });
  });

  it("refuses an admin a rep from another team", async () => {
    db.salesRep.count.mockResolvedValue(0);
    const admin = { role: "ADMIN" as const, repId: null, workspaceId: "8".repeat(24) };
    expect(await startJourney({ repId, date: officeToday(), point: here }, admin)).toMatchObject({ reason: "forbidden" });
    expect(db.salesRep.count.mock.calls[0][0]).toEqual({ where: { id: repId, workspaceId: admin.workspaceId } });
    expect(db.journey.create).not.toHaveBeenCalled();
  });

  it("resumes a journey left on as a new stretch from the new position", async () => {
    db.journey.findUnique.mockResolvedValue(record({ segment: 2 }));
    db.journey.update.mockResolvedValue(record({ segment: 3 }));
    const moved = { lat: 27.72, lng: 85.34 };
    await startJourney({ repId, date: officeToday(), point: moved }, rep);
    expect(db.journey.update.mock.calls[0][0].data).toMatchObject({ status: "ACTIVE", endedAt: null, segment: 3, lastPoint: moved });
  });

  it("ends a journey forgotten on an earlier day first", async () => {
    db.journey.findUnique.mockResolvedValue(null);
    db.journey.create.mockResolvedValue(record());
    await startJourney({ repId, date: officeToday(), point: here }, rep);
    expect(db.journey.updateMany.mock.calls[0][0]).toMatchObject({ where: { repId, status: "ACTIVE" }, data: { status: "ENDED" } });
  });

  it("refuses another rep's journey and any day but today", async () => {
    expect(await startJourney({ repId: otherRep, date: officeToday(), point: here }, rep)).toMatchObject({ reason: "forbidden" });
    expect(await startJourney({ repId, date: "2020-01-06", point: here }, rep)).toMatchObject({ reason: "invalid" });
    expect(await startJourney({ repId, date: officeToday(), point: { lat: 120, lng: 0 } }, rep)).toMatchObject({ reason: "invalid" });
    expect(db.journey.create).not.toHaveBeenCalled();
  });
});

describe("recording positions", () => {
  it("stores only points newer than the last one, so a retry adds nothing twice", async () => {
    const lastSeenAt = new Date(Date.now() - 60_000);
    db.journey.findFirst.mockResolvedValue({ repId, status: "ACTIVE", segment: 2, lastSeenAt, trail: [] });
    const old = { ...here, at: new Date(Date.now() - 120_000).toISOString() };
    const fresh = { lat: 27.71, lng: 85.33, at: new Date().toISOString() };
    expect(await recordJourneyPoints(journeyId, [old, fresh], rep)).toMatchObject({ ok: true, data: { stored: 1 } });
    const data = db.journey.update.mock.calls[0][0].data;
    expect(data.trail.push).toHaveLength(1);
    expect(data.trail.push[0]).toMatchObject({ lat: 27.71, segment: 2 });
    expect(data.lastPoint).toEqual({ lat: 27.71, lng: 85.33 });
  });

  it("refuses points for an ended journey or another rep's", async () => {
    const point = [{ ...here, at: new Date().toISOString() }];
    db.journey.findFirst.mockResolvedValue({ repId, status: "ENDED", segment: 1, lastSeenAt: new Date(0), trail: [] });
    expect(await recordJourneyPoints(journeyId, point, rep)).toMatchObject({ reason: "invalid" });
    db.journey.findFirst.mockResolvedValue({ repId: otherRep, status: "ACTIVE", segment: 1, lastSeenAt: new Date(0), trail: [] });
    expect(await recordJourneyPoints(journeyId, point, rep)).toMatchObject({ reason: "forbidden" });
    expect(db.journey.update).not.toHaveBeenCalled();
  });
});

describe("ending a journey", () => {
  it("ends it and splits the trail into stretches for the map", async () => {
    db.journey.findFirst.mockResolvedValue({ repId, status: "ACTIVE" });
    db.journey.update.mockResolvedValue(record({ status: "ENDED", endedAt: new Date() }));
    const result = await endJourney(journeyId, rep);
    expect(db.journey.findFirst.mock.calls[0][0].where).toEqual({ id: journeyId, workspaceId: TEST_WORKSPACE });
    expect(db.journey.update.mock.calls[0][0].data).toMatchObject({ status: "ENDED" });
    // The second stretch has a single point, so there is no line to draw for it.
    expect(result).toMatchObject({ ok: true, data: { status: "ENDED", trail: [[here, { lat: 27.701, lng: 85.321 }]] } });
  });
});

describe("the way from the rep's position", () => {
  const routeDayId = "d".repeat(24);
  const done = { ...storedStop("1".repeat(24), 1), status: "VISITED" };
  const next = storedStop("2".repeat(24), 2);
  const last = storedStop("3".repeat(24), 3);
  const office = { lat: 27.7, lng: 85.3 };

  beforeEach(() => {
    db.routeDay.findFirst.mockResolvedValue({ stops: [last, done, next], plan: { office } });
    db.lead.findMany.mockResolvedValue([
      { id: next.leadId, lat: 27.71, lng: 85.33 },
      { id: last.leadId, lat: 27.72, lng: 85.34 },
    ]);
  });

  const legs = [{ km: 1.2, minutes: 4 }, { km: 2, minutes: 6 }, { km: 4.5, minutes: 14 }];

  it("starts at the rep, skips recorded stops in plan order, and ends at the office", async () => {
    const router = vi.fn().mockResolvedValue({ points: [here, here], legs });
    const path = await loadJourneyPath(TEST_WORKSPACE, routeDayId, here, "drive", router);
    expect(router.mock.calls[0][0]).toEqual([here, { lat: 27.71, lng: 85.33 }, { lat: 27.72, lng: 85.34 }, office]);
    expect(path).toMatchObject({
      source: "road",
      legs: [{ leadId: next.leadId, km: 1.2 }, { leadId: last.leadId, minutes: 6 }],
      home: { km: 4.5, minutes: 14 },
    });
  });

  it("leads back to the office once every stop is done", async () => {
    db.routeDay.findFirst.mockResolvedValue({ stops: [done], plan: { office } });
    const away = { lat: 27.75, lng: 85.36 };
    const router = vi.fn().mockResolvedValue({ points: [away, office], legs: [{ km: 8, minutes: 20 }] });
    const path = await loadJourneyPath(TEST_WORKSPACE, routeDayId, away, "drive", router);
    expect(router.mock.calls[0][0]).toEqual([away, office]);
    expect(path).toMatchObject({ legs: [], home: { km: 8, minutes: 20 } });
  });

  it("has no way left once the rep is back at the office", async () => {
    db.routeDay.findFirst.mockResolvedValue({ stops: [done], plan: { office } });
    const router = vi.fn();
    expect(await loadJourneyPath(TEST_WORKSPACE, routeDayId, office, "drive", router)).toMatchObject({ points: [], home: null });
    expect(router).not.toHaveBeenCalled();
  });

  it("falls back to straight lines with estimated times when directions fail", async () => {
    const path = await loadJourneyPath(TEST_WORKSPACE, routeDayId, here, "walk", vi.fn().mockRejectedValue(new Error("down")));
    expect(path.source).toBe("straight");
    expect(path.legs).toHaveLength(2);
    expect(path.legs[0].minutes).toBeGreaterThan(0);
    expect(path.home?.km).toBeGreaterThan(0);
  });

  it("reads OSRM legs in km and minutes", () => {
    expect(parseOsrmLegs({ routes: [{ legs: [{ distance: 2500, duration: 330 }] }] })).toEqual([{ km: 2.5, minutes: 6 }]);
    expect(parseOsrmLegs({ routes: [{ legs: [{ distance: "far" }] }] })).toBeNull();
  });
});
