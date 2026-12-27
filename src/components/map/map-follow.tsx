import * as React from "react";
import type { Map as LeafletMap } from "leaflet";
import { LocateFixed } from "lucide-react";
import { useMap } from "react-leaflet";
import { Button } from "@/components/ui/button";
import type { MapPoint } from "./types";

/** Close enough to see the next street corner while walking. */
const FOLLOW_ZOOM = 17;

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface FollowYouProps {
  you: MapPoint | null;
  following: boolean;
  onStop: () => void;
}

/**
 * Keeps the rep's dot in the middle of the map as they move, like a phone's own maps app. Moving the
 * map by hand stops it, until the rep taps Follow me.
 */
export function FollowYou({ you, following, onStop }: FollowYouProps) {
  const map = useMap();
  const lat = you?.lat;
  const lng = you?.lng;
  const hasZoomed = React.useRef(false);

  React.useEffect(() => {
    map.on("dragstart", onStop);
    return () => {
      map.off("dragstart", onStop);
    };
  }, [map, onStop]);

  React.useEffect(() => {
    if (!following) {
      hasZoomed.current = false;
      return;
    }
    if (lat === undefined || lng === undefined) return;
    const animate = !prefersReducedMotion();
    // The first fix zooms in to street level; after that the map only slides along.
    if (!hasZoomed.current) {
      map.setView([lat, lng], Math.max(map.getZoom(), FOLLOW_ZOOM), { animate });
      hasZoomed.current = true;
    } else {
      map.panTo([lat, lng], { animate, duration: 0.8 });
    }
  }, [map, following, lat, lng]);

  return null;
}

/** Brings back following after the rep moved the map to look around. */
export function FollowButton({ map, onFollow }: { map: LeafletMap; onFollow: () => void }) {
  return (
    <div data-map-overlay className="absolute right-3 bottom-3 z-1000">
      <Button
        size="sm"
        className="h-11 bg-pop shadow-pop sm:h-8"
        leadingIcon={<LocateFixed aria-hidden />}
        onClick={() => {
          map.stop();
          onFollow();
        }}
      >
        Follow me
      </Button>
    </div>
  );
}
