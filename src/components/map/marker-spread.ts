import type { MapLead } from "./types";

/** Four decimals is about 11 metres: the same building for a rep on the street. */
const SAME_PLACE_DECIMALS = 4;

/**
 * Leads in one building share a point, and the top marker would hide the rest. This sets them side
 * by side.
 *
 * @param step - Gap between neighbours in pixels for one lead
 * @returns Pixels to shift each shared marker to the right. Leads with a place of their own are left out.
 */
export function spreadMarkers(leads: MapLead[], step: (lead: MapLead) => number): Map<string, number> {
  const places = new Map<string, MapLead[]>();
  for (const lead of leads) {
    const key = `${lead.lat.toFixed(SAME_PLACE_DECIMALS)},${lead.lng.toFixed(SAME_PLACE_DECIMALS)}`;
    const place = places.get(key);
    if (place) place.push(lead);
    else places.set(key, [lead]);
  }
  const shifts = new Map<string, number>();
  for (const place of places.values()) {
    if (place.length === 1) continue;
    place.forEach((lead, index) => shifts.set(lead.id, (index - (place.length - 1) / 2) * step(lead)));
  }
  return shifts;
}
