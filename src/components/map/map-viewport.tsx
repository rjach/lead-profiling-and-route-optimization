import * as React from "react";
import { latLngBounds, type FitBoundsOptions, type Map as LeafletMap } from "leaflet";
import { useMap } from "react-leaflet";
import type { LeadMapProps, MapLead, MapPoint, MapRoute } from "./types";

/** Close enough to read street names, never so close that one lead fills the map. */
const MAX_FIT_ZOOM = 16;
/** Room for the pins at the edges: more at the top, where the office pin stands above its point, and at the right for the zoom buttons. */
const FIT_OPTIONS: FitBoundsOptions = {
  paddingTopLeft: [28, 44],
  paddingBottomRight: [76, 28],
  maxZoom: MAX_FIT_ZOOM,
};
const SELECTED_PADDING: [number, number] = [56, 56];

interface MapViewportProps {
  office: LeadMapProps["office"];
  leads: MapLead[];
  routes: MapRoute[];
  fitTo: NonNullable<LeadMapProps["fitTo"]>;
  selectedLeadId: string | null;
  dragging: boolean;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function pointsToFrame({ office, leads, routes, fitTo }: MapViewportProps): MapPoint[] {
  const routePoints = routes.flatMap((route) => route.points);
  if (fitTo === "routes" && routePoints.length > 0) return [office, ...routePoints];
  return [office, ...leads, ...routePoints];
}

/** Changes only when the frame does, so a new selection or colour never moves the map. */
function boundsKey(points: MapPoint[]): string {
  return latLngBounds(points.map(({ lat, lng }) => [lat, lng])).toBBoxString();
}

function frame(map: LeafletMap, key: string, animate: boolean): void {
  const [west, south, east, north] = key.split(",").map(Number);
  map.fitBounds([[south, west], [north, east]], { ...FIT_OPTIONS, animate });
}

/** Event the zoom controls fire to bring everything back into view. */
export const RESET_VIEW_EVENT = "rounds:resetview";

/** Keeps the map framed: on new data, on resize until the user moves it, and on selection. */
export function MapViewport(props: MapViewportProps) {
  const { leads, selectedLeadId, dragging } = props;
  const map = useMap();
  const key = boundsKey(pointsToFrame(props));
  const movedByUser = React.useRef(false);
  const hasFramed = React.useRef(false);

  React.useEffect(() => {
    movedByUser.current = false;
    frame(map, key, hasFramed.current && !prefersReducedMotion());
    hasFramed.current = true;
    const reset = () => {
      movedByUser.current = false;
      frame(map, key, !prefersReducedMotion());
    };
    const observer = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
      if (!movedByUser.current) frame(map, key, false);
    });
    observer.observe(map.getContainer());
    map.on(RESET_VIEW_EVENT, reset);
    return () => {
      observer.disconnect();
      map.off(RESET_VIEW_EVENT, reset);
    };
  }, [map, key]);

  React.useEffect(() => {
    const markMoved = () => {
      movedByUser.current = true;
    };
    const container = map.getContainer();
    const gestures = ["wheel", "dblclick", "keydown"] as const;
    map.on("dragstart", markMoved);
    for (const gesture of gestures) container.addEventListener(gesture, markMoved, { passive: true });
    return () => {
      map.off("dragstart", markMoved);
      for (const gesture of gestures) container.removeEventListener(gesture, markMoved);
    };
  }, [map]);

  React.useEffect(() => {
    if (dragging) map.dragging.enable();
    else map.dragging.disable();
  }, [map, dragging]);

  const selected = leads.find((lead) => lead.id === selectedLeadId);
  const selectedLat = selected?.lat;
  const selectedLng = selected?.lng;
  React.useEffect(() => {
    if (selectedLat === undefined || selectedLng === undefined) return;
    map.panInside([selectedLat, selectedLng], { padding: SELECTED_PADDING, animate: !prefersReducedMotion() });
  }, [map, selectedLat, selectedLng]);

  return null;
}
