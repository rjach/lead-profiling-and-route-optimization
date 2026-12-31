const KM_PER_DEGREE_LAT = 110.574;
const KM_PER_DEGREE_LNG_AT_EQUATOR = 111.32;

export type LatLng = { lat: number; lng: number };

/** A rectangle on the map, in degrees. */
export type MapCell = { south: number; west: number; north: number; east: number };

function kmPerDegreeLng(lat: number): number {
  return KM_PER_DEGREE_LNG_AT_EQUATOR * Math.cos((lat * Math.PI) / 180);
}

/**
 * Position of a point relative to an origin, on a flat grid.
 *
 * @param origin - The reference point, normally the office
 * @param point - The point to locate
 * @returns Km east and km north of the origin. Negative means west or south.
 */
export function offsetKm(origin: LatLng, point: LatLng): { eastKm: number; northKm: number } {
  return {
    eastKm: (point.lng - origin.lng) * kmPerDegreeLng(origin.lat),
    northKm: (point.lat - origin.lat) * KM_PER_DEGREE_LAT,
  };
}

/** Straight-line distance between two points, in km. */
export function distanceKm(from: LatLng, to: LatLng): number {
  const { eastKm, northKm } = offsetKm(from, to);
  return Math.hypot(eastKm, northKm);
}

/** The square with sides of 2 × halfSideKm, centred on `center`. */
export function squareAround(center: LatLng, halfSideKm: number): MapCell {
  const latSpan = halfSideKm / KM_PER_DEGREE_LAT;
  const lngSpan = halfSideKm / kmPerDegreeLng(center.lat);
  return {
    south: center.lat - latSpan,
    west: center.lng - lngSpan,
    north: center.lat + latSpan,
    east: center.lng + lngSpan,
  };
}

/** Split a cell into perSide × perSide equal cells, row by row from the south-west corner. */
export function splitCell(cell: MapCell, perSide: number): MapCell[] {
  const latStep = (cell.north - cell.south) / perSide;
  const lngStep = (cell.east - cell.west) / perSide;
  const cells: MapCell[] = [];
  for (let row = 0; row < perSide; row += 1) {
    for (let column = 0; column < perSide; column += 1) {
      cells.push({
        south: cell.south + row * latStep,
        west: cell.west + column * lngStep,
        north: cell.south + (row + 1) * latStep,
        east: cell.west + (column + 1) * lngStep,
      });
    }
  }
  return cells;
}

export function cellCenter(cell: MapCell): LatLng {
  return { lat: (cell.south + cell.north) / 2, lng: (cell.west + cell.east) / 2 };
}

export function cellContains(cell: MapCell, point: LatLng): boolean {
  return (
    point.lat >= cell.south &&
    point.lat <= cell.north &&
    point.lng >= cell.west &&
    point.lng <= cell.east
  );
}

/** Distance from a point to the nearest part of a cell, in km. Zero when the point is inside. */
export function distanceToCellKm(point: LatLng, cell: MapCell): number {
  const nearest = {
    lat: Math.min(Math.max(point.lat, cell.south), cell.north),
    lng: Math.min(Math.max(point.lng, cell.west), cell.east),
  };
  return distanceKm(point, nearest);
}

/**
 * The point at a grid offset from an origin. The inverse of `offsetKm`.
 *
 * @param origin - The reference point, normally the office
 * @param offset - Km east and km north of the origin
 */
export function pointAtOffsetKm(origin: LatLng, offset: { eastKm: number; northKm: number }): LatLng {
  return {
    lat: origin.lat + offset.northKm / KM_PER_DEGREE_LAT,
    lng: origin.lng + offset.eastKm / kmPerDegreeLng(origin.lat),
  };
}

/** The eight compass directions, clockwise from north. */
export const COMPASS_SECTORS = ["North", "North-east", "East", "South-east", "South", "South-west", "West", "North-west"] as const;
export type CompassSector = (typeof COMPASS_SECTORS)[number];

/** Closer than this the direction is noise: the lead is next door to the office. */
const NEXT_DOOR_KM = 0.1;
export const NEXT_DOOR = "Next to the office";

/**
 * Which way a point lies from an origin, in eight 45° sectors.
 *
 * @returns "North", "South-east" and so on, or NEXT_DOOR within 100 m
 */
export function compassSector(origin: LatLng, point: LatLng): CompassSector | typeof NEXT_DOOR {
  const { eastKm, northKm } = offsetKm(origin, point);
  if (Math.hypot(eastKm, northKm) < NEXT_DOOR_KM) return NEXT_DOOR;
  // Bearing clockwise from north, then shifted half a sector so north covers -22.5° to 22.5°.
  const bearing = (Math.atan2(eastKm, northKm) * 180) / Math.PI;
  const sector = Math.floor((((bearing + 360) % 360) + 22.5) / 45) % COMPASS_SECTORS.length;
  return COMPASS_SECTORS[sector];
}
