/** A marker and its name, in map pixels. */
export type LabelCandidate = {
  id: string;
  /** Centre of the marker. */
  x: number;
  y: number;
  /** Half the marker's drawn size. */
  radius: number;
  /** Width of the drawn name, padding included. */
  width: number;
  /** Higher goes first when names compete for room. */
  priority: number;
  /** Drawn even when no side is free, for the selected lead. */
  always?: boolean;
};

export type PlacedLabel = { id: string; left: number; top: number };

/** A rectangle in map pixels. */
export type Box = { left: number; top: number; right: number; bottom: number };

export const LABEL_HEIGHT = 20;
const LABEL_GAP = 4;
/** Neighbours are looked up by grid cell, so 400 names stay fast on every zoom. */
const CELL_SIZE = 64;

export type LabelRoom = {
  /** The part of the map on screen. Names stay inside it. */
  view: Box;
  /** What else names must not cover: the office pin and the controls. */
  obstacles?: Box[];
};

/**
 * Picks a side for each name (right, left, below, above) where it is fully in view and covers no
 * marker, obstacle or other name. A name with no free side is left out until the map moves.
 *
 * @param candidates - Every marker on the map with the size of its name
 * @returns The top left corner of each name that fits
 */
export function placeLabels(candidates: LabelCandidate[], { view, obstacles = [] }: LabelRoom): PlacedLabel[] {
  const taken = new BoxIndex();
  for (const obstacle of obstacles) taken.add(obstacle);
  for (const { id, x, y, radius } of candidates) {
    taken.add({ left: x - radius, right: x + radius, top: y - radius, bottom: y + radius }, id);
  }
  const placed: PlacedLabel[] = [];
  for (const candidate of [...candidates].sort((a, b) => b.priority - a.priority)) {
    if (!isInside({ left: candidate.x, right: candidate.x, top: candidate.y, bottom: candidate.y }, view)) continue;
    const sides = sidesOf(candidate, view).filter((side) => isInside(side, view));
    const free = sides.find((side) => !taken.overlaps(side, candidate.id));
    const box = free ?? (candidate.always ? sides[0] : undefined);
    if (!box) continue;
    taken.add(box);
    placed.push({ id: candidate.id, left: box.left, top: box.top });
  }
  return placed;
}

function sidesOf({ x, y, radius, width }: LabelCandidate, view: Box): Box[] {
  const offset = radius + LABEL_GAP;
  const middle = y - LABEL_HEIGHT / 2;
  // Under or over its marker a name can slide along to stay in view.
  const slid = Math.max(view.left, Math.min(x - width / 2, view.right - width));
  return [
    boxAt(x + offset, middle, width),
    boxAt(x - offset - width, middle, width),
    boxAt(slid, y + offset, width),
    boxAt(slid, y - offset - LABEL_HEIGHT, width),
  ];
}

function boxAt(left: number, top: number, width: number): Box {
  return { left, top, right: left + width, bottom: top + LABEL_HEIGHT };
}

class BoxIndex {
  private readonly cells = new Map<string, { box: Box; owner?: string }[]>();

  add(box: Box, owner?: string): void {
    for (const key of cellsOf(box)) {
      const cell = this.cells.get(key);
      if (cell) cell.push({ box, owner });
      else this.cells.set(key, [{ box, owner }]);
    }
  }

  overlaps(box: Box, ignoredOwner: string): boolean {
    return cellsOf(box).some((key) =>
      this.cells.get(key)?.some((entry) => entry.owner !== ignoredOwner && intersects(entry.box, box)),
    );
  }
}

function cellsOf(box: Box): string[] {
  const keys: string[] = [];
  for (let column = Math.floor(box.left / CELL_SIZE); column * CELL_SIZE <= box.right; column += 1) {
    for (let row = Math.floor(box.top / CELL_SIZE); row * CELL_SIZE <= box.bottom; row += 1) {
      keys.push(`${column}:${row}`);
    }
  }
  return keys;
}

function isInside(inner: Box, outer: Box): boolean {
  return inner.left >= outer.left && inner.right <= outer.right && inner.top >= outer.top && inner.bottom <= outer.bottom;
}

function intersects(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}
