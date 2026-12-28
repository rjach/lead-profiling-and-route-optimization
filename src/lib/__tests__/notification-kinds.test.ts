import { describe, expect, it } from "vitest";
import {
  DEFAULT_NOTIFICATION_PREFS,
  NOTIFICATION_KINDS,
  notificationKindsFor,
  readNotificationPrefs,
  wantsNotification,
} from "../notification-kinds";

describe("notification preferences", () => {
  it("starts with every kind on, also for accounts saved before preferences existed", () => {
    expect(readNotificationPrefs({})).toEqual(DEFAULT_NOTIFICATION_PREFS);
    expect(readNotificationPrefs({ notificationsOff: null, mutedNotifications: null })).toEqual({ enabled: true, muted: [] });
    for (const kind of NOTIFICATION_KINDS) expect(wantsNotification(DEFAULT_NOTIFICATION_PREFS, kind.id)).toBe(true);
  });

  it("skips a muted kind, and every kind while notifications are off", () => {
    const prefs = readNotificationPrefs({ mutedNotifications: ["REP_HEADED_OUT", "GONE", "REP_HEADED_OUT"] });
    expect(prefs.muted).toEqual(["REP_HEADED_OUT"]);
    expect(wantsNotification(prefs, "REP_HEADED_OUT")).toBe(false);
    expect(wantsNotification(prefs, "REP_ENDED_DAY")).toBe(true);
    const off = readNotificationPrefs({ notificationsOff: true });
    expect(wantsNotification(off, "NEW_ROUTE")).toBe(false);
  });

  it("always sends messages without a kind, like an invite or a test", () => {
    expect(wantsNotification({ enabled: false, muted: [] }, undefined)).toBe(true);
  });

  it("offers each role only its own kinds", () => {
    expect(notificationKindsFor("ADMIN").map((kind) => kind.id)).toContain("REP_HEADED_OUT");
    expect(notificationKindsFor("ADMIN").map((kind) => kind.id)).not.toContain("NEW_ROUTE");
    expect(notificationKindsFor("REP").map((kind) => kind.id)).toEqual(["NEW_ROUTE", "ROUTE_CHANGED", "FOLLOW_UP"]);
  });
});
