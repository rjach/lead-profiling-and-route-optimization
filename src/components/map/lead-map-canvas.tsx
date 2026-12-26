"use client";

import "leaflet/dist/leaflet.css";
import "./lead-map.css";

import * as React from "react";
import { svg, type Map as LeafletMap } from "leaflet";
import { AttributionControl, MapContainer, TileLayer } from "react-leaflet";
import { useMediaQuery } from "@/components/ui/use-media-query";
import { LeadMarker, OfficeMarker } from "./map-markers";
import { MapLabels } from "./map-labels";
import { MapRouteLine } from "./map-route-line";
import { MapViewport } from "./map-viewport";
import { MapZoomControls } from "./map-zoom-controls";
import { markerSize } from "./marker-icons";
import { spreadMarkers } from "./marker-spread";
import type { LeadMapProps, MapPoint } from "./types";

const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';
const MIN_ZOOM = 10;
const MAX_ZOOM = 19;
const START_ZOOM = 14;
/** Half steps let a short route fill a small map instead of dropping a whole zoom level. */
const ZOOM_SNAP = 0.5;
/** Draws routes half a screen past the edge, so a pan does not reveal a cut line. */
const ROUTE_OVERDRAW = 0.5;

const NO_ROUTES: NonNullable<LeadMapProps["routes"]> = [];

function isOnMap({ lat, lng }: MapPoint): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng);
}

/** The Leaflet half of `LeadMap`. Only ever loaded in the browser. */
export default function LeadMapCanvas({
  office,
  leads,
  routes = NO_ROUTES,
  selectedLeadId = null,
  onSelectLead,
  showNames = false,
  fitTo = "all",
  pageScroll = false,
}: Omit<LeadMapProps, "className">) {
  const [map, setMap] = React.useState<LeafletMap | null>(null);
  const [renderer] = React.useState(() => svg({ padding: ROUTE_OVERDRAW }));
  const isTouch = useMediaQuery("(pointer: coarse)");
  const placedLeads = React.useMemo(() => leads.filter(isOnMap), [leads]);
  const shifts = React.useMemo(
    () => spreadMarkers(placedLeads, ({ band, label }) => markerSize(band, Boolean(label))),
    [placedLeads],
  );
  const drawnRoutes = React.useMemo(
    () => routes.map((route) => ({ ...route, points: route.points.filter(isOnMap) })),
    [routes],
  );

  return (
    <>
      <MapContainer
        ref={setMap}
        className="lead-map"
        center={[office.lat, office.lng]}
        zoom={START_ZOOM}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        zoomSnap={ZOOM_SNAP}
        zoomControl={false}
        attributionControl={false}
        scrollWheelZoom={!pageScroll}
        renderer={renderer}
      >
        <AttributionControl prefix={false} />
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} maxZoom={MAX_ZOOM} />
        {drawnRoutes.map((route) => (
          <MapRouteLine key={route.id} route={route} />
        ))}
        <OfficeMarker office={office} />
        {placedLeads.map((lead) => (
          <LeadMarker
            key={lead.id}
            lead={lead}
            shiftX={shifts.get(lead.id)}
            selected={lead.id === selectedLeadId}
            onSelect={onSelectLead}
          />
        ))}
        {showNames ? <MapLabels office={office} leads={placedLeads} shifts={shifts} selectedLeadId={selectedLeadId} /> : null}
        <MapViewport
          office={office}
          leads={placedLeads}
          routes={drawnRoutes}
          fitTo={fitTo}
          selectedLeadId={selectedLeadId}
          dragging={!(pageScroll && isTouch)}
        />
      </MapContainer>
      {map ? <MapZoomControls map={map} /> : null}
    </>
  );
}
