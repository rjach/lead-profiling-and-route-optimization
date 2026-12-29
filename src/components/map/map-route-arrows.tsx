import * as React from "react";
import { divIcon, type DivIcon, type Map as LeafletMap } from "leaflet";
import { Marker, useMap } from "react-leaflet";
import { toThemeColor } from "./map-colors";
import { markerSize, OFFICE_PIN_HEIGHT, OFFICE_SIZE } from "./marker-icons";
import { placeArrows, type ArrowObstacle } from "./route-arrows";
import type { MapLead, MapPoint, MapRoute } from "./types";

/** Far enough apart to stay quiet, close enough that every street of the route shows its way. */
const ARROW_SPACING_PX = 150;
/** The first arrow sits just clear of the office pin, so the way out shows at once. */
const FIRST_ARROW_PX = 40;
const END_MARGIN_PX = 36;
const NUDGE_PX = 12;
const HEADING_SPAN_PX = 10;
const MIN_ARROW_GAP_PX = 30;
/** Half a line casing plus half an arrow: the two ways of one street sit side by side, not on top. */
const SIDE_OFFSET_PX = 13;
const ARROW_SIZE = 18;
const START_TAG_WIDTH = 58;
const START_TAG_HEIGHT = 22;
/** Gap between the top of the office pin and the Start tag above it. */
const START_TAG_GAP_PX = 6;
/** Room kept around a stop marker, past its own radius. */
const STOP_CLEARANCE_PX = 8;
/** Under every lead and office marker, so stops stay on top where they meet. */
const ARROW_Z = -1000;
/** Over the office pin, which it labels. */
const START_TAG_Z = 4000;
const SVG_NS = "http://www.w3.org/2000/svg";
/**
 * A solid arrowhead pointing right. Unlike an open chevron it still reads as an arrow when turned
 * diagonally, where a chevron looks like the corner of a street.
 */
const ARROWHEAD_PATH = "M5 4.5 20 12 5 19.5 8.5 12Z";

/** @returns An arrowhead in the route's colour, turned the way the route runs */
function arrowIcon(angle: number, color: string): DivIcon {
  const holder = document.createElement("span");
  holder.className = "route-arrow";
  holder.style.transform = `rotate(${angle}deg)`;
  holder.style.setProperty("--route-color", color);
  const icon = document.createElementNS(SVG_NS, "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", ARROWHEAD_PATH);
  icon.append(path);
  holder.append(icon);
  return divIcon({ html: holder, className: "route-arrow-marker", iconSize: [ARROW_SIZE, ARROW_SIZE] });
}

/** @returns A tag such as "Start" that stands above the office pin */
function officeTagIcon(text: string, color: string): DivIcon {
  const tag = document.createElement("span");
  tag.className = "route-start";
  tag.style.setProperty("--route-color", color);
  tag.textContent = text;
  return divIcon({
    html: tag,
    className: "route-arrow-marker",
    iconSize: [START_TAG_WIDTH, START_TAG_HEIGHT],
    iconAnchor: [START_TAG_WIDTH / 2, OFFICE_PIN_HEIGHT + START_TAG_GAP_PX + START_TAG_HEIGHT],
  });
}

/** Stops and the office pin, in pixels, so no arrow covers a number or the building. */
function obstaclesFor(map: LeafletMap, leads: readonly MapLead[], office: MapPoint | null, hasStartTag: boolean): ArrowObstacle[] {
  const obstacles = leads.map((lead) => {
    const { x, y } = map.latLngToLayerPoint(lead);
    return { x, y, radius: markerSize(lead.band, Boolean(lead.label)) / 2 + STOP_CLEARANCE_PX };
  });
  if (office) {
    const tip = map.latLngToLayerPoint(office);
    // The pin stands above its point, so its middle is half its height up.
    obstacles.push({ x: tip.x, y: tip.y - OFFICE_PIN_HEIGHT / 2, radius: OFFICE_SIZE / 2 + STOP_CLEARANCE_PX });
    if (hasStartTag) {
      const tagMiddle = tip.y - OFFICE_PIN_HEIGHT - START_TAG_GAP_PX - START_TAG_HEIGHT / 2;
      obstacles.push({ x: tip.x, y: tagMiddle, radius: START_TAG_WIDTH / 2 + STOP_CLEARANCE_PX });
    }
  }
  return obstacles;
}

function layOut(map: LeafletMap, route: MapRoute, leads: readonly MapLead[], office: MapPoint | null) {
  const path = route.points.map((point) => map.latLngToLayerPoint(point));
  const placements = placeArrows(path, {
    spacing: ARROW_SPACING_PX,
    firstAt: FIRST_ARROW_PX,
    endMargin: END_MARGIN_PX,
    nudge: NUDGE_PX,
    headingSpan: HEADING_SPAN_PX,
    minGap: MIN_ARROW_GAP_PX,
    sideOffset: SIDE_OFFSET_PX,
    obstacles: obstaclesFor(map, leads, office, Boolean(route.officeTag)),
  });
  return placements.map((placement) => ({ placement, position: map.layerPointToLatLng([placement.x, placement.y]) }));
}

interface MapRouteArrowsProps {
  route: MapRoute;
  leads: readonly MapLead[];
  /** The office pin when it is drawn: arrows stay clear of it, and the Start tag stands on it. */
  office: MapPoint | null;
}

/**
 * Arrowheads along a route that show which way to go, and a tag such as "Start" on the office pin
 * when the route has one. Spaced in screen pixels, so they are laid out again after every zoom.
 */
export function MapRouteArrows({ route, leads, office }: MapRouteArrowsProps) {
  const map = useMap();
  const [zoom, setZoom] = React.useState(() => map.getZoom());
  React.useEffect(() => {
    const onZoom = () => setZoom(map.getZoom());
    map.on("zoomend viewreset", onZoom);
    return () => {
      map.off("zoomend viewreset", onZoom);
    };
  }, [map]);

  const color = toThemeColor(route.color);
  const arrows = React.useMemo(() => {
    void zoom; // Pixel positions change with the zoom, so a zoom lays the arrows out again.
    if (route.points.length < 2) return [];
    return layOut(map, route, leads, office).map(({ placement, position }) => ({
      position,
      icon: arrowIcon(placement.angle, color),
    }));
  }, [map, zoom, route, leads, office, color]);
  const { officeTag } = route;
  const tagIcon = React.useMemo(() => (officeTag ? officeTagIcon(officeTag, color) : null), [officeTag, color]);

  return (
    <>
      {arrows.map(({ position, icon }, index) => (
        <Marker key={index} position={position} icon={icon} interactive={false} keyboard={false} zIndexOffset={ARROW_Z} />
      ))}
      {tagIcon && office ? (
        <Marker position={office} icon={tagIcon} interactive={false} keyboard={false} zIndexOffset={START_TAG_Z} />
      ) : null}
    </>
  );
}
