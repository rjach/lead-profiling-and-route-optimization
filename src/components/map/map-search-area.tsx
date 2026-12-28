import * as React from "react";
import type { Circle as LeafletCircle } from "leaflet";
import { Circle } from "react-leaflet";

const METRES_PER_KM = 1000;
const OUTLINE_WIDTH = 1.5;
/** Dashes read as "an area", where a solid ring would read as a route or a boundary. */
const DASH = "6 6";
const FILL_OPACITY = 0.07;

const OPTIONS = { weight: OUTLINE_WIDTH, dashArray: DASH, fillOpacity: FILL_OPACITY, interactive: false };

/**
 * The area lead searches cover: a dashed ring around the office. Leaflet writes colours as
 * attributes, and a style is what lets the CSS variable follow the light and dark theme.
 */
export function MapSearchArea({ office, radiusKm }: { office: { lat: number; lng: number }; radiusKm: number }) {
  const ref = React.useRef<LeafletCircle>(null);
  React.useEffect(() => {
    const element = ref.current?.getElement();
    if (!(element instanceof SVGElement)) return;
    element.style.stroke = "var(--accent)";
    element.style.fill = "var(--accent)";
  }, [radiusKm]);
  return <Circle ref={ref} center={[office.lat, office.lng]} radius={radiusKm * METRES_PER_KM} pathOptions={OPTIONS} />;
}
