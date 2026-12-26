"use client";

import * as React from "react";

/** Breakpoints shared by components that leave things out of the render on small screens. */
export const BREAKPOINTS = { sm: 640, md: 768, lg: 1024, xl: 1280 } as const;
export type Breakpoint = keyof typeof BREAKPOINTS;

/**
 * Subscribes to a media query. The server and the first client render use `serverValue`,
 * so markup that must be right on first paint should use CSS instead.
 *
 * @param query - A media query such as "(min-width: 768px)"
 * @param serverValue - Value used while rendering on the server and during hydration
 * @returns Whether the query matches
 */
export function useMediaQuery(query: string, serverValue = false): boolean {
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

/**
 * True when the viewport is at least as wide as the named breakpoint.
 *
 * @param breakpoint - One of sm, md, lg, xl
 * @param serverValue - Value used on the server and during hydration (desktop by default)
 */
export function useBreakpoint(breakpoint: Breakpoint, serverValue = true): boolean {
  return useMediaQuery(`(min-width: ${BREAKPOINTS[breakpoint]}px)`, serverValue);
}
