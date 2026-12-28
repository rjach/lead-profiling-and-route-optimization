import { describe, expect, it } from "vitest";

import type { ItineraryStop } from "../itinerary-data";
import { googleNavigationLink } from "../journey/journey-panel";
import { trimPathFrom } from "../journey/trim-path";

// A street running north, one point about every 110 m.
const street = Array.from({ length: 10 }, (_, index) => ({ lat: 27.7 + index * 0.001, lng: 85.32 }));

describe("trimPathFrom", () => {
  it("drops the part of the path the rep has walked past", () => {
    const you = { lat: 27.7032, lng: 85.32 };
    const ahead = trimPathFrom(street, you);
    expect(ahead[0]).toEqual(you);
    expect(ahead[1]).toEqual(street[4]);
    expect(ahead).toHaveLength(1 + street.length - 4);
  });

  it("keeps the whole path when the rep has left it", () => {
    const you = { lat: 27.7, lng: 85.33 };
    expect(trimPathFrom(street, you)).toEqual([you, ...street]);
  });

  it("does not jump ahead to a far part of the path that comes back near the rep", () => {
    const loop = [...street, { lat: 27.709, lng: 85.321 }, { lat: 27.7001, lng: 85.3201 }];
    const you = { lat: 27.7, lng: 85.3201 };
    expect(trimPathFrom(loop, you)[1]).toEqual(loop[1]);
  });
});

describe("googleNavigationLink", () => {
  const stop = (order: number, status = "PLANNED") =>
    ({ order, status, leadId: String(order), lead: { lat: 27.7 + order / 100, lng: 85.3 } }) as unknown as ItineraryStop;

  const office = { lat: 27.6, lng: 85.2 };

  it("navigates through the open stops in order and back to the office, from wherever the phone is", () => {
    const url = new URL(googleNavigationLink([stop(1, "VISITED"), stop(2), stop(3)], "walk", office));
    expect(url.searchParams.get("origin")).toBeNull();
    expect(url.searchParams.get("waypoints")).toBe("27.72,85.3|27.73,85.3");
    expect(url.searchParams.get("destination")).toBe("27.6,85.2");
    expect(url.searchParams.get("travelmode")).toBe("walking");
    expect(url.searchParams.get("dir_action")).toBe("navigate");
  });

  it("leads straight back to the office once every stop is done", () => {
    const url = new URL(googleNavigationLink([stop(1, "VISITED")], "drive", office));
    expect(url.searchParams.get("waypoints")).toBeNull();
    expect(url.searchParams.get("destination")).toBe("27.6,85.2");
  });

  it("ends at the tenth stop when the office does not fit in one link", () => {
    const stops = Array.from({ length: 12 }, (_, index) => stop(index + 1));
    const url = new URL(googleNavigationLink(stops, "drive", office));
    expect(url.searchParams.get("waypoints")?.split("|")).toHaveLength(9);
    expect(url.searchParams.get("destination")).toBe("27.8,85.3");
  });
});
