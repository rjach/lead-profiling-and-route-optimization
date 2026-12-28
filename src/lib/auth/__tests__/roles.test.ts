import { describe, expect, it } from "vitest";

import { mayOpenPath, resolveRole } from "../roles";

describe("resolveRole", () => {
  it("keeps reps as reps", () => {
    expect(resolveRole("REP")).toBe("REP");
  });

  it("treats admins and accounts made before roles as admins", () => {
    for (const stored of ["ADMIN", null, undefined, ""]) expect(resolveRole(stored)).toBe("ADMIN");
  });
});

describe("mayOpenPath", () => {
  it("lets an admin open everything", () => {
    for (const path of ["/", "/leads", "/reps", "/plans/abc", "/settings", "/api/leads/find-more"]) {
      expect(mayOpenPath("ADMIN", path)).toBe(true);
    }
  });

  it("lets a rep open their route, itineraries, inbox and own settings", () => {
    for (const path of ["/", "/itinerary/p/r", "/itinerary/road-path/d", "/notifications", "/settings"]) {
      expect(mayOpenPath("REP", path)).toBe(true);
    }
  });

  it("keeps a rep out of the admin screens and data routes", () => {
    for (const path of ["/leads", "/leads/x/visits", "/reps", "/plans", "/plans/p/rep-curve", "/settingsx", "/design", "/api/leads/find-more", "/itineraryx", "/notificationsx"]) {
      expect(mayOpenPath("REP", path)).toBe(false);
    }
  });
});
