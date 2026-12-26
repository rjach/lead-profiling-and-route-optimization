/**
 * Curated palette for colour coding reps on the map and calendar.
 * `hex` is tuned for the light theme (white text passes 4.5:1 on it), `hexDark` for the dark theme
 * (dark text on it). In CSS prefer `repColorVar(id)`, which follows the active theme by itself.
 * These and globals.css are the only places a raw hex value is allowed.
 */
export interface RepColor {
  id: RepColorId;
  name: string;
  hex: string;
  hexDark: string;
}

export type RepColorId = "indigo" | "sky" | "teal" | "olive" | "amber" | "clay" | "rose" | "plum";

export const REP_COLORS: readonly RepColor[] = [
  { id: "indigo", name: "Indigo", hex: "#5f6ab4", hexDark: "#9eacf1" },
  { id: "sky", name: "Sky", hex: "#077bab", hexDark: "#6dbbe8" },
  { id: "teal", name: "Teal", hex: "#008586", hexDark: "#57c5c5" },
  { id: "olive", name: "Olive", hex: "#697b21", hexDark: "#a9bb71" },
  { id: "amber", name: "Amber", hex: "#986603", hexDark: "#d6a866" },
  { id: "clay", name: "Clay", hex: "#a75934", hexDark: "#e79d7b" },
  { id: "rose", name: "Rose", hex: "#a85268", hexDark: "#e796a8" },
  { id: "plum", name: "Plum", hex: "#8f5a9b", hexDark: "#ce9cd9" },
];

const FALLBACK_REP_COLOR = REP_COLORS[0];

/**
 * Looks up a rep colour, falling back to the first one for an unknown id.
 *
 * @param id - Stored colour id, possibly stale or missing
 * @returns The matching palette entry
 */
export function getRepColor(id: string | null | undefined): RepColor {
  return REP_COLORS.find((color) => color.id === id) ?? FALLBACK_REP_COLOR;
}

/**
 * CSS value for a rep colour that switches with the theme.
 *
 * @param id - Stored colour id
 * @returns A `var(--rep-…)` reference for use in `style`
 */
export function repColorVar(id: string | null | undefined): string {
  return `var(--rep-${getRepColor(id).id})`;
}

/**
 * Hex for a rep colour in a given theme, for canvases that cannot read CSS variables (map tiles).
 *
 * @param id - Stored colour id
 * @param theme - Resolved theme name
 * @returns Hex string
 */
export function repColorHex(id: string | null | undefined, theme: "light" | "dark"): string {
  const color = getRepColor(id);
  return theme === "dark" ? color.hexDark : color.hex;
}
