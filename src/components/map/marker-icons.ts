import { divIcon, type DivIcon } from "leaflet";
import type { LeadBand } from "@/components/ui/badge";

const DOT_SIZE: Record<LeadBand, number> = { HIGH: 16, MEDIUM: 12, LOW: 9 };
const LABELLED_SIZE: Record<LeadBand, number> = { HIGH: 26, MEDIUM: 23, LOW: 20 };
/** The clickable box stays this big however small the dot is (WCAG 2.5.8). */
const MIN_HIT_SIZE = 24;
export const OFFICE_SIZE = 30;
const OFFICE_TIP_HEIGHT = 5;
/** From the point on the map to the top of the pin. */
export const OFFICE_PIN_HEIGHT = OFFICE_SIZE + OFFICE_TIP_HEIGHT;
const SVG_NS = "http://www.w3.org/2000/svg";
/** Lucide "building-2", drawn by hand because Leaflet takes DOM nodes, not React elements. */
const OFFICE_ICON_PATHS = [
  "M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z",
  "M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2",
  "M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2",
  "M10 6h4M10 10h4M10 14h4M10 18h4",
];

/** @returns The drawn diameter of a lead marker in pixels */
export function markerSize(band: LeadBand, hasLabel: boolean): number {
  return hasLabel ? LABELLED_SIZE[band] : DOT_SIZE[band];
}

/**
 * Builds the marker as DOM nodes rather than an HTML string: labels and colours come from data, and
 * nodes cannot inject markup.
 *
 * @param shiftX - Pixels to the right of the lead's point, for leads that share one
 */
export function createLeadIcon(band: LeadBand, color: string, label?: string, shiftX = 0): DivIcon {
  const size = markerSize(band, Boolean(label));
  const hitSize = Math.max(size, MIN_HIT_SIZE);
  const dot = document.createElement("span");
  dot.className = "lead-dot";
  dot.style.width = `${size}px`;
  dot.style.height = `${size}px`;
  dot.style.setProperty("--marker-color", color);
  if (label) dot.textContent = label;
  return divIcon({
    html: dot,
    className: "lead-marker",
    iconSize: [hitSize, hitSize],
    iconAnchor: [hitSize / 2 - shiftX, hitSize / 2],
    tooltipAnchor: [shiftX, -size / 2],
  });
}

/** @returns A square pin whose tip sits on the office, unlike any round lead marker */
export function createOfficeIcon(): DivIcon {
  const pin = document.createElement("span");
  pin.className = "office-pin";
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  for (const definition of OFFICE_ICON_PATHS) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", definition);
    svg.append(path);
  }
  pin.append(svg);
  return divIcon({
    html: pin,
    className: "office-marker",
    iconSize: [OFFICE_SIZE, OFFICE_SIZE],
    iconAnchor: [OFFICE_SIZE / 2, OFFICE_PIN_HEIGHT],
    tooltipAnchor: [0, -OFFICE_PIN_HEIGHT],
  });
}

const YOU_SIZE = 18;

/** @returns A dot with a soft pulse, the way phones mark "you are here" */
export function createYouIcon(): DivIcon {
  const dot = document.createElement("span");
  dot.className = "you-dot";
  return divIcon({ html: dot, className: "you-marker", iconSize: [YOU_SIZE, YOU_SIZE], iconAnchor: [YOU_SIZE / 2, YOU_SIZE / 2] });
}
