"use client";

import * as React from "react";
import type { TravelMode } from "@/server/types";

const STORAGE_KEY = "rounds.travel-mode";
const CHANGE_EVENT = "rounds:travel-mode";
const DEFAULT_MODE: TravelMode = "drive";

/** @returns The mode this phone picked, or null when it never picked one */
function readStored(): TravelMode | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === "walk" || stored === "drive" ? stored : null;
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * Walking or riding, remembered on this phone so the rep picks it once.
 *
 * @param planned - How the plan expects the rep to travel, used until the rep picks
 */
export function useTravelMode(planned: TravelMode = DEFAULT_MODE): [TravelMode, (mode: TravelMode) => void] {
  const stored = React.useSyncExternalStore(subscribe, readStored, () => null);
  const mode = stored ?? planned;
  const setMode = React.useCallback((next: TravelMode) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage can be blocked; the choice then lasts until the page closes.
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);
  return [mode, setMode];
}
