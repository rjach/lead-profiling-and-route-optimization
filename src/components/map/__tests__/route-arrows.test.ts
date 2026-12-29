import { describe, expect, it } from "vitest";

import { placeArrows, type ArrowLayout } from "../route-arrows";

const LAYOUT: ArrowLayout = {
  spacing: 100,
  firstAt: 40,
  endMargin: 30,
  nudge: 10,
  headingSpan: 5,
  minGap: 30,
  sideOffset: 12,
  obstacles: [],
};

describe("placeArrows", () => {
  it("spaces arrows along the route", () => {
    const arrows = placeArrows([{ x: 0, y: 0 }, { x: 300, y: 0 }], LAYOUT);
    expect(arrows.map(({ x }) => x)).toEqual([40, 140, 240]);
  });

  it("points each arrow the way the route runs", () => {
    // Right along the top, then down: screen y grows downwards, so down is +90 degrees.
    const arrows = placeArrows([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 300 }], LAYOUT);
    expect(arrows[0].angle).toBeCloseTo(0);
    expect(arrows.at(-1)?.angle).toBeCloseTo(90);
  });

  it("slides an arrow past a stop instead of covering it", () => {
    const arrows = placeArrows([{ x: 0, y: 0 }, { x: 300, y: 0 }], {
      ...LAYOUT,
      obstacles: [{ x: 140, y: 0, radius: 15 }],
    });
    expect(arrows.map(({ x }) => x)).toEqual([40, 160, 240]);
  });

  it("puts the way back beside the way out on a street taken both ways", () => {
    // Out along y = 0 and straight back: the return arrows sit to the left of travel, which is below.
    const arrows = placeArrows([{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 0, y: 0 }], { ...LAYOUT, endMargin: 0 });
    const back = arrows.filter(({ angle }) => Math.abs(angle) > 90);
    expect(back.length).toBeGreaterThan(0);
    for (const arrow of back) expect(arrow.y).toBeCloseTo(12);
  });

  it("does not repeat an arrow that points the same way in the same spot", () => {
    // A route that runs one street twice in the same direction.
    const path = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 0.5 }, { x: 0, y: 0.5 }, { x: 0, y: 1 }, { x: 100, y: 1 }];
    const arrows = placeArrows(path, { ...LAYOUT, spacing: 30, firstAt: 50, endMargin: 0, nudge: 1 });
    const rightward = arrows.filter(({ angle }) => Math.abs(angle) < 45);
    for (const [index, arrow] of rightward.entries()) {
      for (const other of rightward.slice(index + 1)) expect(Math.hypot(arrow.x - other.x, arrow.y - other.y)).toBeGreaterThanOrEqual(30);
    }
  });

  it("puts one arrow in the middle of a route shorter than the start gap", () => {
    expect(placeArrows([{ x: 0, y: 0 }, { x: 30, y: 0 }], LAYOUT)).toEqual([{ x: 15, y: 0, angle: 0 }]);
  });
});
