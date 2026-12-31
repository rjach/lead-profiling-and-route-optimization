import type { Lead, RouteStop, SalesRep } from "@prisma/client";

import type { StoredDay } from "../data/replan";
import type { VisitStatus } from "../types";

export const TEST_OFFICE = { lat: 27.7, lng: 85.3 };
export const TEST_WORKSPACE = "9".repeat(24);

export function storedLead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: "aaaaaaaaaaaaaaaaaaaaaaaa",
    workspaceId: TEST_WORKSPACE,
    googlePlaceId: "place-1",
    name: "Everest Packaging",
    categories: ["PACKAGING"],
    address: "Baneshwor, Kathmandu",
    lat: 27.7,
    lng: 85.3,
    phone: "01-5550100",
    website: null,
    mapsUrl: null,
    rating: 4.5,
    reviewCount: 12,
    openingHours: null,
    createdAt: new Date("2026-12-01T03:15:00.000Z"),
    updatedAt: new Date("2026-12-01T03:15:00.000Z"),
    ...overrides,
  };
}

export function storedRep(overrides: Partial<SalesRep> = {}): SalesRep {
  return {
    id: "bbbbbbbbbbbbbbbbbbbbbbbb",
    workspaceId: TEST_WORKSPACE,
    name: "Sita Gurung",
    phone: null,
    color: "#008586",
    active: true,
    createdAt: new Date("2026-12-02T04:00:00.000Z"),
    updatedAt: new Date("2026-12-02T04:00:00.000Z"),
    ...overrides,
  };
}

export function storedStop(leadId: string, order: number, status: VisitStatus = "PLANNED"): RouteStop {
  return {
    leadId,
    order,
    arrive: "09:10",
    start: "09:10",
    finish: "09:30",
    waitMinutes: 0,
    legKm: 1,
    points: 5,
    status,
    note: null,
    sale: null,
  };
}

/** A route day whose stops are given as "leadId" or "leadId:STATUS". */
export function storedDay(repId: string, day: string, stops: string[]): StoredDay {
  return {
    id: `${repId}-${day}`,
    repId,
    date: new Date(`${day}T00:00:00.000Z`),
    stops: stops.map((stop, index) => {
      const [leadId, status] = stop.split(":");
      return storedStop(leadId, index + 1, (status as VisitStatus | undefined) ?? "PLANNED");
    }),
    totals: { visits: stops.length, points: stops.length * 5, km: stops.length, driveMinutes: 0, waitMinutes: 0, returnTime: "10:00" },
  };
}
