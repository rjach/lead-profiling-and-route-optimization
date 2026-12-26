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
  /** For a map inside a scrolling page: one finger or the wheel scrolls the page, two fingers move the map. */
  pageScroll?: boolean;
  className?: string;
};
