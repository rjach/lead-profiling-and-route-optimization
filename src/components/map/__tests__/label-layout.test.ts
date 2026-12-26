import { describe, expect, it } from "vitest";

import { LABEL_HEIGHT, placeLabels, type LabelCandidate } from "../label-layout";

const VIEW = { left: 0, top: 0, right: 400, bottom: 300 };
const RADIUS = 13;
const WIDTH = 120;

const stop = (id: string, x: number, y: number, more: Partial<LabelCandidate> = {}): LabelCandidate => ({
  id,
  x,
  y,
  radius: RADIUS,
  width: WIDTH,
  priority: 1,
  ...more,
});

describe("placeLabels", () => {
  it("puts a name at the right of its marker when there is room", () => {
    const [label] = placeLabels([stop("a", 100, 100)], { view: VIEW });
    expect(label.left).toBeGreaterThan(100 + RADIUS);
    expect(label.top).toBe(100 - LABEL_HEIGHT / 2);
  });

  it("flips to the left near the right edge", () => {
    const [label] = placeLabels([stop("a", 380, 100)], { view: VIEW });
    expect(label.left + WIDTH).toBeLessThan(380 - RADIUS);
  });

  it("slides a name under its marker into view when neither side has room", () => {
    const view = { ...VIEW, right: 150 };
    const [label] = placeLabels([stop("a", 30, 100)], { view });
    expect(label.left).toBe(0);
    expect(label.top).toBeGreaterThan(100 + RADIUS);
  });

  it("keeps clear of other markers and obstacles", () => {
    const labels = placeLabels([stop("a", 200, 100, { priority: 2 }), stop("b", 240, 100)], {
      view: VIEW,
      obstacles: [{ left: 60, right: 180, top: 80, bottom: 115 }],
    });
    const label = labels.find(({ id }) => id === "a");
    expect(label?.top).toBeGreaterThan(100 + RADIUS);
  });

  it("leaves out markers that are out of view", () => {
    expect(placeLabels([stop("a", 500, 100, { always: true })], { view: VIEW })).toEqual([]);
  });
});
