"use client";

import * as React from "react";
import type { TravelMode } from "@/server/types";

const STORAGE_KEY = "rounds.travel-mode";
const CHANGE_EVENT = "rounds:travel-mode";
const DEFAULT_MODE: TravelMode = "drive";

function read(): TravelMode {
  try {
    return localStorage.getItem(STORAGE_KEY) === "walk" ? "walk" : DEFAULT_MODE;
  } catch {
    return DEFAULT_MODE;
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

/** Walking or driving, remembered on this phone so the rep picks it once. */
export function useTravelMode(): [TravelMode, (mode: TravelMode) => void] {
  const mode = React.useSyncExternalStore(subscribe, read, () => DEFAULT_MODE);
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
