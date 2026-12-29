import * as React from "react";
import type { Polyline as LeafletPolyline } from "leaflet";
import { Polyline } from "react-leaflet";
import { toThemeColor } from "./map-colors";
import type { MapRoute } from "./types";

const LINE_WIDTH = 4;
const CASING_WIDTH = 8;
const CASING_OPACITY = 0.85;
const MUTED_WIDTH = 3;
const MUTED_OPACITY = 0.45;
const DASH = "1 8";
const MIN_POINTS = 2;

/** Leaflet writes colours as attributes; a style is what lets CSS variables follow the theme. */
function useStroke(color: string) {
  const ref = React.useRef<LeafletPolyline>(null);
  React.useEffect(() => {
    const element = ref.current?.getElement();
    if (element instanceof SVGElement) element.style.stroke = color;
  }, [color]);
  return ref;
}

/** One rep's route: the rep's colour over a soft casing in the surface colour. */
export function MapRouteLine({ route }: { route: MapRoute }) {
  const casingRef = useStroke("var(--surface)");
  const lineRef = useStroke(toThemeColor(route.color));
  const lineOptions = React.useMemo(
    () =>
      route.muted
        ? { weight: MUTED_WIDTH, opacity: MUTED_OPACITY, dashArray: route.dashed ? DASH : undefined }
        : { weight: LINE_WIDTH, dashArray: route.dashed ? DASH : undefined },
    [route.dashed, route.muted],
  );
  const hasLine = route.points.length >= MIN_POINTS;
  const positions = hasLine ? route.points : [];
  return (
    <>
      {/* A muted line stays flat, so the leg in focus is the only one that stands off the map. */}
      {route.muted ? null : <Polyline ref={casingRef} positions={positions} pathOptions={CASING_OPTIONS} interactive={false} />}
      <Polyline ref={lineRef} positions={positions} pathOptions={lineOptions} interactive={false} />
    </>
  );
}

const CASING_OPTIONS = { weight: CASING_WIDTH, opacity: CASING_OPACITY };
