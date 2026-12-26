import * as React from "react";
import type { Map as LeafletMap } from "leaflet";
import { Minus, Plus, Scan } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { RESET_VIEW_EVENT } from "./map-viewport";

const BUTTON_CLASS = "rounded-inner pointer-coarse:size-11";

/** Zoom in, zoom out and frame everything, in the app's own buttons. */
export function MapZoomControls({ map }: { map: LeafletMap }) {
  const [zoom, setZoom] = React.useState(() => map.getZoom());

  React.useEffect(() => {
    const update = () => setZoom(map.getZoom());
    map.on("zoomend", update);
    return () => {
      map.off("zoomend", update);
    };
  }, [map]);

  return (
    <div
      role="group"
      aria-label="Map view"
      className="absolute top-3 right-3 z-1000 flex flex-col rounded-control bg-pop p-0.5 shadow-pop"
    >
      <IconButton
        label="Zoom in"
        tooltipSide="left"
        size="md"
        className={BUTTON_CLASS}
        disabled={zoom >= map.getMaxZoom()}
        onClick={() => map.zoomIn()}
      >
        <Plus aria-hidden />
      </IconButton>
      <IconButton
        label="Zoom out"
        tooltipSide="left"
        size="md"
        className={BUTTON_CLASS}
        disabled={zoom <= map.getMinZoom()}
        onClick={() => map.zoomOut()}
      >
        <Minus aria-hidden />
      </IconButton>
      <IconButton
        label="Fit the map to everything"
        tooltipSide="left"
        size="md"
        className={BUTTON_CLASS}
        onClick={() => map.fire(RESET_VIEW_EVENT)}
      >
        <Scan aria-hidden />
      </IconButton>
    </div>
  );
}
