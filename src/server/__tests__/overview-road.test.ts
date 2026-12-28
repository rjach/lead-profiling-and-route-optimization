import { describe, expect, it } from "vitest";

import { nextDayWithStops, pickCurrentPlan, routesOn } from "../data/overview";
import { osrmRouteUrl, osrmTableUrl, parseOsrmRoute, parseOsrmTable } from "../data/road-path";
import type { PlanSummary, PlanView } from "../types";

const summary = (id: string, startDate: string, endDate: string) => ({ id, startDate, endDate }) as PlanSummary;

describe("pickCurrentPlan", () => {
  const newest = summary("newest", "2027-02-01", "2027-02-05");
  const current = summary("current", "2027-01-04", "2027-01-08");

  it("prefers the plan that covers today over a newer one", () => {
    expect(pickCurrentPlan([newest, current], "2027-01-08")?.id).toBe("current");
  });

  it("falls back to the newest plan, or to none", () => {
    expect(pickCurrentPlan([newest, current], "2027-01-09")?.id).toBe("newest");
    expect(pickCurrentPlan([], "2027-01-09")).toBeNull();
  });
});

describe("routes for a day", () => {
  const stop = (leadId: string) => ({ leadId, start: "09:10", status: "PLANNED" });
  const totals = { visits: 0, points: 0, km: 0, driveMinutes: 0, waitMinutes: 0, returnTime: "09:00" };
  const plan = {
    days: ["2027-01-04", "2027-01-05", "2027-01-06"],
    reps: [{ id: "ann", name: "Ann", color: "#008586", active: true }],
    leads: { known: { name: "Everest Packaging" } },
    routeDays: [
      { id: "d1", repId: "ann", date: "2027-01-04", stops: [], totals },
      { id: "d2", repId: "ann", date: "2027-01-05", stops: [], totals },
      { id: "d3", repId: "ann", date: "2027-01-06", stops: [stop("known"), stop("gone")], totals },
    ],
  } as unknown as PlanView;

  it("lists a rep with no stops, and names each stop's lead", () => {
    expect(routesOn(plan, "2027-01-04")).toMatchObject([{ routeDayId: "d1", rep: { name: "Ann" }, stops: [] }]);
    expect(routesOn(plan, "2027-01-06")[0].stops.map((each) => each.leadName)).toEqual(["Everest Packaging", "Unknown lead"]);
  });

  it("finds the next day that has visits", () => {
    expect(nextDayWithStops(plan, "2027-01-04")).toBe("2027-01-06");
    expect(nextDayWithStops(plan, "2027-01-06")).toBeNull();
  });
});

describe("OSRM", () => {
  it("asks with longitude first", () => {
    const url = osrmRouteUrl([{ lat: 27.7, lng: 85.3 }, { lat: 27.71, lng: 85.31 }]);

    expect(url).toBe("https://router.project-osrm.org/route/v1/driving/85.3,27.7;85.31,27.71?overview=full&geometries=geojson");
  });

  it("reads the path back as lat and lng, and rejects an answer without a route", () => {
    const body = { routes: [{ geometry: { coordinates: [[85.3, 27.7], [85.31, 27.71]] } }] };

    expect(parseOsrmRoute(body)).toEqual([{ lat: 27.7, lng: 85.3 }, { lat: 27.71, lng: 85.31 }]);
    expect(parseOsrmRoute({ code: "NoRoute", routes: [] })).toBeNull();
    expect(parseOsrmRoute({ routes: [{ geometry: { coordinates: [[85.3, "x"], [1, 2]] } }] })).toBeNull();
    expect(parseOsrmRoute(null)).toBeNull();
  });
});

describe("osrm table", () => {
  const places = [
    { lat: 27.7, lng: 85.3 },
    { lat: 27.71, lng: 85.31 },
  ];

  it("asks the foot or driving server for durations and distances", () => {
    expect(osrmTableUrl(places, "walk")).toMatch(/routed-foot\/table\/v1\/foot\/85\.3,27\.7;85\.31,27\.71\?annotations=duration,distance$/);
    expect(osrmTableUrl(places, "drive")).toMatch(/router\.project-osrm\.org\/table\/v1\/driving\//);
  });

  it("reads seconds and metres as minutes and km", () => {
    const table = parseOsrmTable({ durations: [[0, 120], [180, 0]], distances: [[0, 600], [900, 0]] }, 2);
    expect(table).toEqual({ minutes: [[0, 2], [3, 0]], km: [[0, 0.6], [0.9, 0]] });
  });

  it("rejects a table with a missing pair or the wrong size", () => {
    expect(parseOsrmTable({ durations: [[0, null], [1, 0]], distances: [[0, 1], [1, 0]] }, 2)).toBeNull();
    expect(parseOsrmTable({ durations: [[0]], distances: [[0]] }, 2)).toBeNull();
    expect(parseOsrmTable(null, 2)).toBeNull();
  });
});
