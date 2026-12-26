/** A position on the flat grid around the office, as `offsetKm` returns it. */
export type GridSpot = { eastKm: number; northKm: number };

/** @returns Grid distance in km: east-west plus north-south, the way streets are driven */
export function travelKm(from: GridSpot, to: GridSpot): number {
  return Math.abs(from.eastKm - to.eastKm) + Math.abs(from.northKm - to.northKm);
}
