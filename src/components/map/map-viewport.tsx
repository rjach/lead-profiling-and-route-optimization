import * as React from "react";
import { latLngBounds, type FitBoundsOptions, type Map as LeafletMap } from "leaflet";
import { useMap } from "react-leaflet";
import { pointAtOffsetKm } from "@/lib/geo";
import { hasRoomForControls } from "./map-room";
import type { LeadMapProps, MapLead, MapPoint, MapRoute } from "./types";

/** Close enough to read street names, never so close that one lead fills the map. */
const MAX_FIT_ZOOM = 16;
/** Room for the pins at the edges: more at the top, where the office pin stands above its point. */
const EDGE_PADDING = 28;
const TOP_PADDING = 44;
/** At the right the zoom buttons need room too, on maps that have them. */
const CONTROLS_PADDING = 76;

function fitOptions(map: LeafletMap): FitBoundsOptions {
  const right = hasRoomForControls(map.getSize()) ? CONTROLS_PADDING : EDGE_PADDING;
  return {
    paddingTopLeft: [EDGE_PADDING, TOP_PADDING],
    paddingBottomRight: [right, EDGE_PADDING],
    maxZoom: MAX_FIT_ZOOM,
  };
}

const SELECTED_PADDING: [number, number] = [56, 56];

interface MapViewportProps {
  office: LeadMapProps["office"];
  leads: MapLead[];
  routes: MapRoute[];
  fitTo: NonNullable<LeadMapProps["fitTo"]>;
  showOffice: boolean;
  /** Keeps the whole search ring in view, so changing the radius changes the frame. */
  searchRadiusKm?: number;
  /** Frame once, then leave the view alone while the data keeps changing, as it does when following a rep. */
  holdFrame: boolean;
  selectedLeadId: string | null;
  dragging: boolean;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** The four points a ring of this radius touches, due north, south, east and west of the office. */
function ringPoints(office: MapPoint, radiusKm: number): MapPoint[] {
  return [
    pointAtOffsetKm(office, { eastKm: 0, northKm: radiusKm }),
    pointAtOffsetKm(office, { eastKm: 0, northKm: -radiusKm }),
    pointAtOffsetKm(office, { eastKm: radiusKm, northKm: 0 }),
    pointAtOffsetKm(office, { eastKm: -radiusKm, northKm: 0 }),
  ];
}

function pointsToFrame({ office, leads, routes, fitTo, showOffice, searchRadiusKm }: MapViewportProps): MapPoint[] {
  const routePoints = routes.flatMap((route) => route.points);
  const start = showOffice ? [office] : [];
  const ring = searchRadiusKm ? ringPoints(office, searchRadiusKm) : [];
  if (fitTo === "routes" && routePoints.length > 0) return [...start, ...routePoints];
  const points = [...start, ...leads, ...routePoints, ...ring];
  return points.length > 0 ? points : [office];
}

/** Changes only when the frame does, so a new selection or colour never moves the map. */
function boundsKey(points: MapPoint[]): string {
  return latLngBounds(points.map(({ lat, lng }) => [lat, lng])).toBBoxString();
}

function frame(map: LeafletMap, key: string, animate: boolean): void {
  const [west, south, east, north] = key.split(",").map(Number);
  map.fitBounds([[south, west], [north, east]], { ...fitOptions(map), animate });
}

/** Event the zoom controls fire to bring everything back into view. */
export const RESET_VIEW_EVENT = "rounds:resetview";

/** Keeps the map framed: on new data, on resize until the user moves it, and on selection. */
export function MapViewport(props: MapViewportProps) {
  const { leads, selectedLeadId, dragging, holdFrame } = props;
  const map = useMap();
  const liveKey = boundsKey(pointsToFrame(props));
  const [heldKey, setHeldKey] = React.useState<string | null>(null);
  if (holdFrame && heldKey === null) setHeldKey(liveKey);
  if (!holdFrame && heldKey !== null) setHeldKey(null);
  const key = holdFrame ? (heldKey ?? liveKey) : liveKey;
  const movedByUser = React.useRef(false);
  const hasFramed = React.useRef(false);

  const isZooming = React.useRef(false);

  // Registered before the framing below, so a frame that waits for `zoomend` finds the flag cleared.
  React.useEffect(() => {
    const markStart = () => {
      isZooming.current = true;
    };
    const markEnd = () => {
      isZooming.current = false;
    };
    map.on("zoomanim", markStart);
    map.on("zoomend", markEnd);
    return () => {
      map.off("zoomanim", markStart);
      map.off("zoomend", markEnd);
    };
  }, [map]);

  React.useEffect(() => {
    const frameNow = () => frame(map, key, false);
    // Leaflet ignores a new view while a zoom animates, so that one is framed when the zoom ends.
    const show = (animate: boolean) => {
      if (isZooming.current) map.once("zoomend", frameNow);
      else frame(map, key, animate);
    };
    const reset = () => {
      movedByUser.current = false;
      show(!prefersReducedMotion());
    };
    const observer = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
      if (!movedByUser.current) show(false);
    });
    movedByUser.current = false;
    show(hasFramed.current && !prefersReducedMotion());
    hasFramed.current = true;
    observer.observe(map.getContainer());
    map.on(RESET_VIEW_EVENT, reset);
    return () => {
      observer.disconnect();
      map.off(RESET_VIEW_EVENT, reset);
      map.off("zoomend", frameNow);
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
