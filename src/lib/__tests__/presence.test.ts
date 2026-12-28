import { describe, expect, it } from "vitest";

import { activeAgo, isOnline, latest, ONLINE_WINDOW_MS } from "../presence";

const now = new Date("2026-12-28T12:00:00Z");
const before = (ms: number) => new Date(now.getTime() - ms);
const MINUTE = 60_000;

describe("isOnline", () => {
  it("counts someone seen within the window as online", () => {
    expect(isOnline(before(20_000), now)).toBe(true);
    expect(isOnline(before(ONLINE_WINDOW_MS + 1), now)).toBe(false);
    expect(isOnline(null, now)).toBe(false);
  });
});

describe("activeAgo", () => {
  it("says how long ago, in short words", () => {
    expect(activeAgo(before(30_000), now)).toBe("just now");
    expect(activeAgo(before(5 * MINUTE), now)).toBe("5 min ago");
    expect(activeAgo(before(3 * 60 * MINUTE + 5 * MINUTE), now)).toBe("3 h ago");
    expect(activeAgo(before(2 * 24 * 60 * MINUTE), now)).toBe("2 d ago");
  });

  it("gives the date once it is more than a week ago", () => {
    expect(activeAgo(new Date("2026-12-12T09:00:00Z"), now)).toBe("on 12 Dec");
  });

  it("never reads a clock running ahead as the future", () => {
    expect(activeAgo(new Date(now.getTime() + 5_000), now)).toBe("just now");
  });
});

describe("latest", () => {
  it("picks the newest time and skips missing ones", () => {
    expect(latest([before(MINUTE), null, before(10), undefined])).toEqual(before(10));
    expect(latest([null, undefined])).toBeNull();
  });
});
