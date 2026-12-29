"use client";

import "leaflet/dist/leaflet.css";
import "./lead-map.css";

import * as React from "react";
import { svg, type Map as LeafletMap } from "leaflet";
import { AttributionControl, MapContainer, TileLayer } from "react-leaflet";
import { useMediaQuery } from "@/components/ui/use-media-query";
import { LeadMarker, OfficeMarker, YouMarker } from "./map-markers";
import { FollowButton, FollowYou } from "./map-follow";
import { MapLabels } from "./map-labels";
import { MapRouteArrows } from "./map-route-arrows";
import { MapRouteLine } from "./map-route-line";
import { MapSearchArea } from "./map-search-area";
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
  you = null,
  showOffice = true,
  follow = false,
  searchRadiusKm,
}: Omit<LeadMapProps, "className">) {
  const [map, setMap] = React.useState<LeafletMap | null>(null);
  const [following, setFollowing] = React.useState(true);
  const stopFollowing = React.useCallback(() => setFollowing(false), []);
  // Each new live session starts following again.
  const [wasLive, setWasLive] = React.useState(follow);
  if (wasLive !== follow) {
    setWasLive(follow);
    if (follow) setFollowing(true);
  }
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
        {searchRadiusKm ? <MapSearchArea office={office} radiusKm={searchRadiusKm} /> : null}
        {drawnRoutes.map((route) => (
          <MapRouteLine key={route.id} route={route} />
        ))}
        {drawnRoutes.map((route) =>
          route.arrows ? (
            <MapRouteArrows key={route.id} route={route} leads={placedLeads} office={showOffice ? office : null} />
          ) : null,
        )}
        {showOffice ? <OfficeMarker office={office} /> : null}
        {you && isOnMap(you) ? <YouMarker you={you} /> : null}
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
          showOffice={showOffice}
          searchRadiusKm={searchRadiusKm}
          holdFrame={follow}
          selectedLeadId={selectedLeadId}
          dragging={!(pageScroll && isTouch)}
        />
        {follow ? <FollowYou you={you} following={following} onStop={stopFollowing} /> : null}
      </MapContainer>
      {map ? <MapZoomControls map={map} /> : null}
      {map && follow && !following ? <FollowButton map={map} onFollow={() => setFollowing(true)} /> : null}
    </>
  );
}
