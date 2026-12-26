"use client";

import * as React from "react";

/** @returns A ref callback and the element's width in px, or null until it is measured */
export function useElementWidth(): [React.RefCallback<HTMLElement>, number | null] {
  const [width, setWidth] = React.useState<number | null>(null);
  const ref = React.useCallback((element: HTMLElement | null) => {
    if (!element) return;
    setWidth(element.clientWidth);
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}
