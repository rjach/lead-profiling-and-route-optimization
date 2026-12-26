import * as React from "react";
import { createPortal } from "react-dom";
import { point, type Map as LeafletMap } from "leaflet";
import { useMap } from "react-leaflet";
import type { LeadBand } from "@/components/ui/badge";
import { placeLabels, type Box, type LabelRoom, type PlacedLabel } from "./label-layout";
import { markerSize, OFFICE_PIN_HEIGHT, OFFICE_SIZE } from "./marker-icons";
import type { MapLead, MapPoint } from "./types";

const LABEL_PADDING_X = 12;
const LABEL_MAX_WIDTH = 180;
/** On a narrow map names are cut shorter, so they still fit beside their markers. */
const LABEL_MAX_SHARE = 0.4;
const LAYOUT_EVENTS = "zoomend moveend viewreset resize";
const LABEL_FONT_FALLBACK = "sans-serif";
const PANE_NAME = "lead-names";
/** Above the markers and below tooltips. Only the selected name may cover a dot. */
const PANE_Z = "610";
/** Gap between a name and the edge of the map. */
const EDGE_INSET = 4;
/** Whatever sits over the map and must stay readable: the zoom buttons and the credit line. */
const OVERLAY_SELECTOR = "[data-map-overlay], .leaflet-control-attribution";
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

function maxLabelWidth(map: LeafletMap): number {
  return Math.min(LABEL_MAX_WIDTH, Math.round(map.getSize().x * LABEL_MAX_SHARE));
}

function createTextMeasurer(container: HTMLElement, maxWidth: number): (text: string) => number {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return () => maxWidth;
  context.font = `500 12px ${getComputedStyle(container).fontFamily || LABEL_FONT_FALLBACK}`;
  return (text) => Math.min(maxWidth, Math.ceil(context.measureText(text).width) + LABEL_PADDING_X);
}

interface MapLabelsProps {
  office: MapPoint;
  leads: MapLead[];
  /** Sideways shift in pixels of markers that share an address. */
  shifts: ReadonlyMap<string, number>;
  selectedLeadId: string | null;
}

/** The room for names, in the layer pixels that markers are placed in. */
function roomForLabels(map: LeafletMap, office: MapPoint): LabelRoom {
  const container = map.getContainer();
  const origin = map.containerPointToLayerPoint(point(0, 0));
  const { x: width, y: height } = map.getSize();
  const view: Box = {
    left: origin.x + EDGE_INSET,
    top: origin.y + EDGE_INSET,
    right: origin.x + width - EDGE_INSET,
    bottom: origin.y + height - EDGE_INSET,
  };
  const frame = container.getBoundingClientRect();
  const overlays = [...(container.parentElement?.querySelectorAll(OVERLAY_SELECTOR) ?? [])].map((element): Box => {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    const [dx, dy] = [origin.x - frame.left, origin.y - frame.top];
    return { left: left + dx, right: right + dx, top: top + dy, bottom: bottom + dy };
  });
  const tip = map.latLngToLayerPoint(office);
  const pin: Box = {
    left: tip.x - OFFICE_SIZE / 2,
    right: tip.x + OFFICE_SIZE / 2,
    top: tip.y - OFFICE_PIN_HEIGHT,
    bottom: tip.y,
  };
  return { view, obstacles: [pin, ...overlays] };
}

function layOut(map: LeafletMap, { office, leads, shifts, selectedLeadId }: MapLabelsProps): PlacedLabel[] {
  const measure = createTextMeasurer(map.getContainer(), maxLabelWidth(map));
  return placeLabels(
    leads.map((lead) => {
      const { x, y } = map.latLngToLayerPoint(lead);
      const always = lead.id === selectedLeadId;
      const priority = always ? SELECTED_PRIORITY : BAND_PRIORITY[lead.band];
      const radius = markerSize(lead.band, Boolean(lead.label)) / 2;
      return { id: lead.id, x: x + (shifts.get(lead.id) ?? 0), y, radius, width: measure(lead.name), priority, always };
    }),
    roomForLabels(map, office),
  );
}

/** Business names beside their markers, laid out again whenever the map has moved, zoomed or changed size. */
export function MapLabels({ office, leads, shifts, selectedLeadId }: MapLabelsProps) {
  const map = useMap();
  const [pane] = React.useState(() => getPane(map));
  const [labels, setLabels] = React.useState<PlacedLabel[]>([]);

  React.useEffect(() => {
    const update = () => setLabels(layOut(map, { office, leads, shifts, selectedLeadId }));
    const frame = requestAnimationFrame(update);
    map.on(LAYOUT_EVENTS, update);
    return () => {
      cancelAnimationFrame(frame);
      map.off(LAYOUT_EVENTS, update);
    };
  }, [map, office, leads, shifts, selectedLeadId]);

  const nameById = React.useMemo(() => new Map(leads.map((lead) => [lead.id, lead.name])), [leads]);
  return createPortal(
    labels.map(({ id, left, top }) => (
      <span
        key={id}
        aria-hidden
        className="lead-name"
        style={{ maxWidth: maxLabelWidth(map), transform: `translate(${Math.round(left)}px, ${Math.round(top)}px)` }}
      >
        {nameById.get(id)}
      </span>
    )),
    pane,
  );
}
