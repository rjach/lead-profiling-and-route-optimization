"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { cn } from "@/components/ui/cn";
import { LeadMapSkeleton } from "./lead-map-skeleton";
import type { LeadMapProps } from "./types";

export { LeadMapSkeleton } from "./lead-map-skeleton";
export type { LeadMapProps, MapLead, MapRoute } from "./types";

// Leaflet touches `window` as soon as it is imported, so it only loads in the browser.
const LeadMapCanvas = dynamic(() => import("./lead-map-canvas"), {
  ssr: false,
  loading: () => <LeadMapSkeleton />,
});

/**
 * Next keeps a left page mounted but hidden and runs its effect cleanups, which is where Leaflet
 * destroys its map. A new key gives the page a fresh map when it is shown again.
 */
function useKeyPerShowing(): number {
  const [key, setKey] = React.useState(0);
  React.useLayoutEffect(() => () => setKey((current) => current + 1), []);
  return key;
}

/**
 * The office, leads and routes on a street map. It fills its parent, so give the parent or
 * `className` a height.
 */
export function LeadMap({ className, ...props }: LeadMapProps) {
  const mapKey = useKeyPerShowing();
  return (
    <div className={cn("relative isolate h-full w-full overflow-hidden bg-bg-subtle", className)}>
      <LeadMapCanvas key={mapKey} {...props} />
    </div>
  );
}
