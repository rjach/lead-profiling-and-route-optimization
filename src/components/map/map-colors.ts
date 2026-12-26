import type { LeadBand } from "@/components/ui/badge";
import { REP_COLORS, repColorVar } from "@/components/ui/rep-colors";

/** Bands use the colours of their badge, so the map and the lead list agree. */
const BAND_COLOR: Record<LeadBand, string> = {
  HIGH: "var(--accent)",
  MEDIUM: "var(--warning-text)",
  LOW: "var(--fg-3)",
};

/**
 * Reps are stored with their light theme hex. Swapping it for the CSS variable makes markers and
 * routes follow the theme without redrawing the map.
 *
 * @param color - Any CSS colour
 * @returns The matching `var(--rep-…)`, or the colour unchanged when it is not in the palette
 */
export function toThemeColor(color: string): string {
  const known = REP_COLORS.find(({ hex, hexDark }) => [hex, hexDark].includes(color.toLowerCase()));
  return known ? repColorVar(known.id) : color;
}

/** @returns The CSS colour of a lead marker: its own colour when given, else its band's */
export function leadColor(lead: { band: LeadBand; color?: string }): string {
  return lead.color ? toThemeColor(lead.color) : BAND_COLOR[lead.band];
}
