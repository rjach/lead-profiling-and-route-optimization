import { REP_COLORS, type RepColorId } from "@/components/ui/rep-colors";

/**
 * Reps store the light-theme hex; the UI works with palette ids so colours follow the theme.
 *
 * @param hex - Colour stored on a rep
 * @returns The palette id, or null for a colour outside the palette (a removed rep)
 */
export function repColorIdFromHex(hex: string): RepColorId | null {
  return REP_COLORS.find((color) => color.hex === hex.toLowerCase())?.id ?? null;
}

/** @returns The first colour no rep has yet, or the first of the palette when all are taken */
export function firstFreeColorId(usedIds: readonly RepColorId[]): RepColorId {
  return (REP_COLORS.find((color) => !usedIds.includes(color.id)) ?? REP_COLORS[0]).id;
}
