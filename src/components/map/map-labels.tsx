import * as React from "react";
import { createPortal } from "react-dom";
import type { Map as LeafletMap } from "leaflet";
import { useMap } from "react-leaflet";
import type { LeadBand } from "@/components/ui/badge";
import { placeLabels, type PlacedLabel } from "./label-layout";
import { markerSize } from "./marker-icons";
import type { MapLead } from "./types";

const LABEL_PADDING_X = 12;
const LABEL_MAX_WIDTH = 180;
const LABEL_FONT_FALLBACK = "sans-serif";
const PANE_NAME = "lead-names";
/** Above the markers and below tooltips. Only the selected name may cover a dot. */
const PANE_Z = "610";
const SELECTED_PRIORITY = 10;
const BAND_PRIORITY: Record<LeadBand, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };

function getPane(map: LeafletMap): HTMLElement {
  const existing = map.getPane(PANE_NAME);
  if (existing) return existing;
  const pane = map.createPane(PANE_NAME);
  pane.style.zIndex = PANE_Z;
  pane.style.pointerEvents = "none";
  // Leaflet hides this class while a zoom animates, when the names would be in the wrong place.
  pane.classList.add("leaflet-zoom-hide");
  return pane;
}

function createTextMeasurer(container: HTMLElement): (text: string) => number {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return () => LABEL_MAX_WIDTH;
  context.font = `500 12px ${getComputedStyle(container).fontFamily || LABEL_FONT_FALLBACK}`;
  return (text) => Math.min(LABEL_MAX_WIDTH, Math.ceil(context.measureText(text).width) + LABEL_PADDING_X);
}

interface MapLabelsProps {
  leads: MapLead[];
  /** Sideways shift in pixels of markers that share an address. */
  shifts: ReadonlyMap<string, number>;
  selectedLeadId: string | null;
}

function layOut(map: LeafletMap, { leads, shifts, selectedLeadId }: MapLabelsProps): PlacedLabel[] {
  const measure = createTextMeasurer(map.getContainer());
  return placeLabels(
    leads.map((lead) => {
      const { x, y } = map.latLngToLayerPoint(lead);
      const always = lead.id === selectedLeadId;
      const priority = always ? SELECTED_PRIORITY : BAND_PRIORITY[lead.band];
      const radius = markerSize(lead.band, Boolean(lead.label)) / 2;
      return { id: lead.id, x: x + (shifts.get(lead.id) ?? 0), y, radius, width: measure(lead.name), priority, always };
    }),
  );
}

/** Business names beside their markers, laid out again after every zoom. */
export function MapLabels({ leads, shifts, selectedLeadId }: MapLabelsProps) {
  const map = useMap();
  const [pane] = React.useState(() => getPane(map));
  const [labels, setLabels] = React.useState<PlacedLabel[]>([]);

  React.useEffect(() => {
    const update = () => setLabels(layOut(map, { leads, shifts, selectedLeadId }));
    const frame = requestAnimationFrame(update);
    map.on("zoomend viewreset", update);
    return () => {
      cancelAnimationFrame(frame);
      map.off("zoomend viewreset", update);
    };
  }, [map, leads, shifts, selectedLeadId]);

  const nameById = React.useMemo(() => new Map(leads.map((lead) => [lead.id, lead.name])), [leads]);
  return createPortal(
    labels.map(({ id, left, top }) => (
      <span
        key={id}
        aria-hidden
        className="lead-name"
        style={{ maxWidth: LABEL_MAX_WIDTH, transform: `translate(${Math.round(left)}px, ${Math.round(top)}px)` }}
      >
        {nameById.get(id)}
      </span>
    )),
    pane,
  );
}
