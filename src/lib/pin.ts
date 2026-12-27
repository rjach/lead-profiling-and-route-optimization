/** Five decimals is about a metre: as exact as a phone or a map click can be. */
const PIN_DECIMALS = 5;

/** @returns The position as "lat, lng" with five decimals, the way Google Maps shows one */
export function formatPin(point: { lat: number; lng: number }): string {
  return `${point.lat.toFixed(PIN_DECIMALS)}, ${point.lng.toFixed(PIN_DECIMALS)}`;
}
