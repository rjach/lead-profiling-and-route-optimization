/** A point in screen pixels. */
export type PixelPoint = { x: number; y: number };

/** A spot the arrows keep clear of, such as a numbered stop, and how far. */
export type ArrowObstacle = PixelPoint & { radius: number };

export type ArrowPlacement = PixelPoint & {
  /** Degrees clockwise from pointing right, the way the route runs at this spot. */
  angle: number;
};

export type ArrowLayout = {
  /** Pixels between arrows. */
  spacing: number;
  /** Pixels along the route to the first arrow, so the way out of the start shows at once. */
  firstAt: number;
  /** No arrow this close to the end, where the route meets its start again. */
  endMargin: number;
  /** Pixels to slide an arrow along the route when it lands on an obstacle or another arrow. */
  nudge: number;
  /** Pixels either side of an arrow used to read the route's heading, so bends in a street do not twist it. */
  headingSpan: number;
  /** Two arrows closer than this would read as one. */
  minGap: number;
  /**
   * Where the route comes back along a street in the other direction, the second arrow moves this far
   * to the left of the way it runs, so the two directions sit side by side.
   */
  sideOffset: number;
  obstacles: readonly ArrowObstacle[];
};

const DEGREES_PER_RADIAN = 180 / Math.PI;
const RADIANS_PER_DEGREE = Math.PI / 180;
const HALF_TURN = 180;
const FULL_TURN = 360;
/** Arrows more than this far apart in heading run opposite ways along a street. */
const OPPOSITE_DEGREES = 90;
/** How many nudges an arrow gets before it is left out. */
const MAX_NUDGES = 6;

type Walk = { path: readonly PixelPoint[]; distances: number[]; length: number };

function measure(path: readonly PixelPoint[]): Walk {
  const distances = [0];
  for (let index = 1; index < path.length; index += 1) {
    const from = path[index - 1];
    const to = path[index];
    distances.push(distances[index - 1] + Math.hypot(to.x - from.x, to.y - from.y));
  }
  return { path, distances, length: distances[distances.length - 1] ?? 0 };
}

/** @returns The point `distance` pixels along the route, clamped to its ends */
function pointAt(walk: Walk, distance: number): PixelPoint {
  const { path, distances, length } = walk;
  const target = Math.min(Math.max(distance, 0), length);
  let index = 1;
  while (index < distances.length - 1 && distances[index] < target) index += 1;
  const from = path[index - 1];
  const to = path[index];
  const span = distances[index] - distances[index - 1];
  const along = span === 0 ? 0 : (target - distances[index - 1]) / span;
  return { x: from.x + (to.x - from.x) * along, y: from.y + (to.y - from.y) * along };
}

function headingAt(walk: Walk, distance: number, span: number): number {
  const behind = pointAt(walk, distance - span);
  const ahead = pointAt(walk, distance + span);
  return Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * DEGREES_PER_RADIAN;
}

/** @returns 0 to 180, how far apart two headings point */
function turnBetween(a: number, b: number): number {
  const difference = Math.abs(a - b) % FULL_TURN;
  return difference > HALF_TURN ? FULL_TURN - difference : difference;
}

function distance(a: PixelPoint, b: PixelPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** @returns The point moved `by` pixels to the left of the heading, on screen */
function toTheLeft(point: PixelPoint, angle: number, by: number): PixelPoint {
  const left = (angle - OPPOSITE_DEGREES) * RADIANS_PER_DEGREE;
  return { x: point.x + Math.cos(left) * by, y: point.y + Math.sin(left) * by };
}

/**
 * Where an arrow can go at this spot: on the line, beside it when the route already passed here the
 * other way, or nowhere when it would cover a stop or repeat an arrow pointing the same way.
 */
function fit(point: PixelPoint, angle: number, placed: readonly ArrowPlacement[], layout: ArrowLayout): PixelPoint | null {
  const isOpposite = (each: ArrowPlacement) => turnBetween(each.angle, angle) > OPPOSITE_DEGREES;
  // Beside the line, an arrow the other way is meant to sit close: only same-way arrows are too near.
  const isClear = (spot: PixelPoint, besideTheLine: boolean) =>
    !layout.obstacles.some((each) => distance(each, spot) < each.radius) &&
    !placed.some((each) => distance(each, spot) < layout.minGap && !(besideTheLine && isOpposite(each)));
  const near = placed.filter((each) => distance(each, point) < layout.minGap);
  if (near.length === 0) return isClear(point, false) ? point : null;
  if (!near.every(isOpposite)) return null;
  const beside = toTheLeft(point, angle, layout.sideOffset);
  return isClear(beside, true) ? beside : null;
}

/**
 * Where to draw direction arrows along a route, in screen pixels: about one every `spacing` pixels
 * from `firstAt`, each turned the way the route runs, or one in the middle of a route too short for that. None covers a stop, none repeats a nearby arrow
 * going the same way, and a street the route takes both ways gets one arrow for each way, side by side.
 *
 * @param path - The route in screen pixels, in travel order
 * @returns The arrows in travel order
 */
export function placeArrows(path: readonly PixelPoint[], layout: ArrowLayout): ArrowPlacement[] {
  const walk = measure(path);
  const last = walk.length - layout.endMargin;
  const placed: ArrowPlacement[] = [];
  for (let target = layout.firstAt; target <= last; target += layout.spacing) {
    for (let nudge = 0; nudge <= MAX_NUDGES; nudge += 1) {
      const along = target + nudge * layout.nudge;
      if (along > last) break;
      const angle = headingAt(walk, along, layout.headingSpan);
      const spot = fit(pointAt(walk, along), angle, placed, layout);
      if (!spot) continue;
      placed.push({ ...spot, angle });
      break;
    }
  }
  // A leg shorter than the first gap still needs to say which way it goes.
  if (placed.length === 0 && walk.length > 0) {
    const middle = walk.length / 2;
    const angle = headingAt(walk, middle, layout.headingSpan);
    const spot = fit(pointAt(walk, middle), angle, placed, layout);
    if (spot) placed.push({ ...spot, angle });
  }
  return placed;
}
