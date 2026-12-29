import type { LeadBand } from "@/components/ui/badge";

export type MapPoint = { lat: number; lng: number };

export type MapLead = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  band: LeadBand;
  /** Any CSS colour. A palette hex from `REP_COLORS` follows the theme by itself. */
  color?: string;
  /** Drawn inside the marker, for example a stop number. */
  label?: string;
};

export type MapRoute = {
  id: string;
  /** Any CSS colour. A palette hex from `REP_COLORS` follows the theme by itself. */
  color: string;
  points: MapPoint[];
  dashed?: boolean;
  /** Draws chevrons along the line, pointing the way the route runs. */
  arrows?: boolean;
  /** With `arrows`: a tag on the office pin, such as "Start" for a route that leaves the office. */
  officeTag?: string;
  /** A thin, faded line: the rest of the day around the leg in focus. */
  muted?: boolean;
};

export type LeadMapProps = {
  office: { name: string; lat: number; lng: number };
  leads: MapLead[];
  routes?: MapRoute[];
  selectedLeadId?: string | null;
  onSelectLead?: (id: string) => void;
  /** Permanent business names. Names that would cover each other wait for a closer zoom. */
  showNames?: boolean;
  /** What to frame. The map refits when the data changes. */
  fitTo?: "all" | "routes";
  /** Where the rep is, drawn as a pulsing dot. `label` names it for screen readers and the tooltip. */
  you?: { lat: number; lng: number; label: string } | null;
  /**
   * Live mode: the map keeps `you` centred as it moves and stops refitting to the data, until the
   * rep moves the map by hand. A Follow me button brings it back.
   */
  follow?: boolean;
  /** False hides the office pin, for a route that starts where the rep is. */
  showOffice?: boolean;
  /** Draws the lead search area as a dashed ring around the office, and frames the map to hold all of it. */
  searchRadiusKm?: number;
  /** For a map inside a scrolling page: one finger or the wheel scrolls the page, two fingers move the map. */
  pageScroll?: boolean;
  className?: string;
};
