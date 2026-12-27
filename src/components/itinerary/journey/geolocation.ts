import { detectPlatform } from "@/components/pwa/pwa-client";

/** A position from the phone, with how sure it is. */
export type GeoFix = { lat: number; lng: number; accuracyM: number; at: number };

/** A first fix may take a while outdoors with a cold GPS, but a rep should not wait forever. */
const FIRST_FIX_TIMEOUT_MS = 20_000;
/** A fix this recent is good enough to start from. */
const FIRST_FIX_MAX_AGE_MS = 30_000;

export const WATCH_OPTIONS: PositionOptions = { enableHighAccuracy: true, maximumAge: 5_000, timeout: 60_000 };

/** @returns Whether this browser can report a position at all */
export function canLocate(): boolean {
  return typeof navigator !== "undefined" && "geolocation" in navigator;
}

export function toFix(position: GeolocationPosition): GeoFix {
  const { latitude, longitude, accuracy } = position.coords;
  return { lat: latitude, lng: longitude, accuracyM: accuracy, at: position.timestamp };
}

/** Asks for the current position. The first call is what shows the browser's permission prompt. */
export function locateOnce(): Promise<GeoFix> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition((position) => resolve(toFix(position)), reject, {
      enableHighAccuracy: true,
      timeout: FIRST_FIX_TIMEOUT_MS,
      maximumAge: FIRST_FIX_MAX_AGE_MS,
    });
  });
}

/**
 * Whether location is already allowed, so a journey left on can resume without a tap. Unknown
 * (Safari before 16, or the Permissions API missing) counts as not allowed.
 */
export async function isLocationAllowed(): Promise<boolean> {
  try {
    const status = await navigator.permissions?.query({ name: "geolocation" });
    return status?.state === "granted";
  } catch {
    return false;
  }
}

function isPositionError(error: unknown): error is GeolocationPositionError {
  return typeof error === "object" && error !== null && "code" in error && "PERMISSION_DENIED" in error;
}

/** @returns What went wrong and what the rep can do about it */
export function locationErrorMessage(error: unknown): string {
  if (!isPositionError(error)) return "Your position could not be read. Try again in a moment.";
  if (error.code === error.PERMISSION_DENIED) {
    return detectPlatform() === "ios"
      ? "Location is blocked for Rounds. Open Settings, then Privacy and Security, then Location Services, allow it for Safari Websites, and try again."
      : "Location is blocked for Rounds. Tap the icon beside the address bar, allow Location, and try again.";
  }
  if (error.code === error.TIMEOUT) return "Finding your position took too long. Step outside or near a window, then try again.";
  return "Your phone could not find its position. Check that location is turned on, then try again.";
}

/** @returns True when the rep has blocked location, so trying again without changing settings will not help */
export function isPermissionDenied(error: unknown): boolean {
  return isPositionError(error) && error.code === error.PERMISSION_DENIED;
}
