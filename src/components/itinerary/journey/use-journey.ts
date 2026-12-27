"use client";

import * as React from "react";
import { distanceKm } from "@/lib/geo";
import { endJourney, startJourney } from "@/server/journey-actions";
import type { Day, JourneyPointInput, JourneyView, LatLngPoint } from "@/server/types";
import {
  canLocate,
  isLocationAllowed,
  isPermissionDenied,
  locateOnce,
  locationErrorMessage,
  toFix,
  WATCH_OPTIONS,
  type GeoFix,
} from "./geolocation";

/** A fix less sure than this is shown but not kept on the trail, so the line does not zigzag. */
const MAX_KEPT_ACCURACY_M = 80;
/** Keep a point once the rep has moved this far, or this long has passed while standing. */
const MIN_STEP_KM = 0.02;
const MIN_STEP_MS = 60_000;
/** How often collected points go to the server while the app is open: often enough for an admin to follow along. */
const FLUSH_EVERY_MS = 10_000;
/** Points sent per request, matching what the server accepts. */
const BATCH_SIZE = 200;
/** Points held while offline. Older ones go first; the position itself is never lost. */
const MAX_QUEUED_POINTS = 1000;
/** Points drawn for the stretch since this start, so a long session stays smooth. */
const MAX_SESSION_POINTS = 800;

const UNREACHABLE = "Rounds could not be reached. Check your connection and try again.";

export type JourneyPhase =
  /** No journey today yet. */
  | "idle"
  /** Waiting for the first position and the server. */
  | "locating"
  /** Following the phone's position. */
  | "tracking"
  /** On, but the app was closed or tracking stopped: resume from where the rep is now. */
  | "paused"
  | "ended";

export interface JourneyState {
  journey: JourneyView | null;
  phase: JourneyPhase;
  /** The latest position while tracking. */
  position: GeoFix | null;
  /** The way travelled, including the stretch since this start. */
  trail: LatLngPoint[][];
  error: string | null;
  /** Start today's journey, or resume it from the current position. */
  start: () => Promise<void>;
  end: () => Promise<boolean>;
}

function pointsUrl(journeyId: string): string {
  return `/itinerary/journey/${journeyId}/points`;
}

/** Whether a new fix is worth adding to the trail. */
function isWorthKeeping(fix: GeoFix, last: GeoFix | null): boolean {
  if (fix.accuracyM > MAX_KEPT_ACCURACY_M) return false;
  if (!last) return true;
  return distanceKm(last, fix) >= MIN_STEP_KM || fix.at - last.at >= MIN_STEP_MS;
}

const toInput = (fix: GeoFix): JourneyPointInput => ({ lat: fix.lat, lng: fix.lng, at: new Date(fix.at).toISOString() });

interface UseJourneyOptions {
  repId: string;
  date: Day;
  initial: JourneyView | null;
  /** Only today's route can be travelled, and only by the rep themself. */
  canTravel: boolean;
}

/**
 * A rep's journey for today: starting it from where they are, following the phone while the app is
 * open, sending the way travelled to the server, and picking it back up after the app was closed.
 */
export function useJourney({ repId, date, initial, canTravel }: UseJourneyOptions): JourneyState {
  const [journey, setJourney] = React.useState(initial);
  const [tracking, setTracking] = React.useState(false);
  const [locating, setLocating] = React.useState(false);
  const [position, setPosition] = React.useState<GeoFix | null>(null);
  const [sessionTrail, setSessionTrail] = React.useState<LatLngPoint[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const queue = React.useRef<JourneyPointInput[]>([]);
  const lastKept = React.useRef<GeoFix | null>(null);
  const journeyId = journey?.id ?? null;

  /** Sends what is queued. `beacon` is for a closing page, where a normal request may be cut off. */
  const flush = React.useCallback(
    async (beacon = false) => {
      if (!journeyId || queue.current.length === 0) return;
      const batch = queue.current.slice(0, BATCH_SIZE);
      const body = JSON.stringify(batch);
      if (beacon && navigator.sendBeacon?.(pointsUrl(journeyId), new Blob([body], { type: "application/json" }))) {
        queue.current = queue.current.slice(batch.length);
        return;
      }
      try {
        const response = await fetch(pointsUrl(journeyId), { method: "POST", body, keepalive: true });
        // Sent, or refused for good (an ended or deleted journey): either way these points are done.
        if (response.ok || (response.status >= 400 && response.status < 500)) {
          queue.current = queue.current.slice(batch.length);
        }
        if (response.status === 400 || response.status === 404) setTracking(false);
      } catch {
        // Offline: the points wait for the next try.
      }
    },
    [journeyId],
  );

  const keep = React.useCallback((fix: GeoFix) => {
    if (!isWorthKeeping(fix, lastKept.current)) return;
    lastKept.current = fix;
    queue.current = [...queue.current, toInput(fix)].slice(-MAX_QUEUED_POINTS);
    setSessionTrail((current) => [...current, { lat: fix.lat, lng: fix.lng }].slice(-MAX_SESSION_POINTS));
  }, []);

  const start = React.useCallback(async () => {
    if (!canLocate()) {
      setError("This browser cannot share its location. Open Rounds in Chrome or Safari on your phone.");
      return;
    }
    setLocating(true);
    setError(null);
    try {
      const fix = await locateOnce();
      const result = await startJourney(repId, date, { lat: fix.lat, lng: fix.lng });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      lastKept.current = fix;
      setJourney(result.data);
      setPosition(fix);
      setSessionTrail([{ lat: fix.lat, lng: fix.lng }]);
      setTracking(true);
    } catch (caught) {
      setError(caught instanceof Error && !("code" in caught) ? UNREACHABLE : locationErrorMessage(caught));
    } finally {
      setLocating(false);
    }
  }, [repId, date]);

  const end = React.useCallback(async () => {
    if (!journeyId) return false;
    await flush();
    try {
      const result = await endJourney(journeyId);
      if (!result.ok) {
        setError(result.error);
        return false;
      }
      setTracking(false);
      setJourney(result.data);
      setError(null);
      return true;
    } catch {
      setError(UNREACHABLE);
      return false;
    }
  }, [journeyId, flush]);

  // Opening the app on a journey that is still on picks it up at once when location is allowed.
  // Otherwise the rep taps Resume, which is what shows the permission prompt.
  const shouldResume = canTravel && initial?.status === "ACTIVE";
  React.useEffect(() => {
    if (!shouldResume || !canLocate()) return;
    let live = true;
    void isLocationAllowed().then((allowed) => {
      if (live && allowed) void start();
    });
    return () => {
      live = false;
    };
  }, [shouldResume, start]);

  // Follows the phone while tracking. The browser stops reporting when the app is closed or the
  // screen locks; the next start resumes from wherever the rep is by then.
  React.useEffect(() => {
    if (!tracking) return;
    const watchId = navigator.geolocation.watchPosition(
      (raw) => {
        const fix = toFix(raw);
        setPosition(fix);
        keep(fix);
      },
      (watchError) => {
        if (!isPermissionDenied(watchError)) return;
        setTracking(false);
        setError(locationErrorMessage(watchError));
      },
      WATCH_OPTIONS,
    );
    const timer = window.setInterval(() => void flush(), FLUSH_EVERY_MS);
    const sendOnLeave = () => {
      if (document.visibilityState === "hidden") void flush(true);
    };
    const sendOnClose = () => void flush(true);
    document.addEventListener("visibilitychange", sendOnLeave);
    window.addEventListener("pagehide", sendOnClose);
    return () => {
      navigator.geolocation.clearWatch(watchId);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", sendOnLeave);
      window.removeEventListener("pagehide", sendOnClose);
      void flush();
    };
  }, [tracking, keep, flush]);

  const phase: JourneyPhase = locating
    ? "locating"
    : tracking
      ? "tracking"
      : journey?.status === "ACTIVE"
        ? "paused"
        : journey?.status === "ENDED"
          ? "ended"
          : "idle";
  const trail = React.useMemo(
    () => (sessionTrail.length > 1 ? [...(journey?.trail ?? []), sessionTrail] : (journey?.trail ?? [])),
    [journey?.trail, sessionTrail],
  );

  return { journey, phase, position: tracking ? position : null, trail, error, start, end };
}
