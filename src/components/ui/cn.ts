import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/*
 * tailwind-merge has to know the project's theme keys. Without them it reads a custom colour
 * such as `text-accent-fg` as a font size and drops it next to `text-body`, so a primary button
 * silently loses its text colour.
 */
const COLOR_KEYS = [
  "bg", "bg-subtle", "surface", "pop", "fill", "fill-2", "hover", "press", "overlay",
  "line", "line-strong", "line-hover", "fg", "fg-2", "fg-3", "fg-disabled",
  "accent", "accent-hover", "accent-fg", "accent-subtle", "accent-text", "ring",
  "danger", "danger-hover", "danger-fg", "danger-text", "danger-subtle",
  "warning-text", "warning-subtle", "success-text", "success-subtle", "info-text", "info-subtle",
  "tooltip", "tooltip-fg", "rep-fg", "white", "black",
];
const TEXT_SIZE_KEYS = ["caption", "small", "body", "title", "heading", "display"];
const RADIUS_KEYS = ["inner", "control", "pop", "card", "modal"];
const SHADOW_KEYS = ["xs", "edge", "edge-danger", "control", "thumb", "pop", "modal"];
const EASE_KEYS = ["out", "out-expo", "smooth-out", "in-out", "drawer"];
const DURATION_KEYS = ["micro", "quick", "fast", "medium", "slow"];

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      color: COLOR_KEYS,
      text: TEXT_SIZE_KEYS,
      radius: RADIUS_KEYS,
      shadow: SHADOW_KEYS,
      ease: EASE_KEYS,
    },
    classGroups: {
      duration: [{ duration: DURATION_KEYS }],
    },
  },
});

/**
 * Joins class names and resolves Tailwind conflicts, later classes winning.
 *
 * @param inputs - Class names, arrays or condition maps, as accepted by clsx
 * @returns One class string with conflicting utilities removed
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
