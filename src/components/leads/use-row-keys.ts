"use client";

import * as React from "react";
import type { LeadView } from "@/server/types";

/** Frames to wait for a virtualised row to be drawn after scrolling to it. */
const MAX_FRAMES = 12;

interface RowKeysOptions {
  leads: readonly LeadView[];
  selectedId: string | null;
  rowHeight: number;
  /** Names the current filters and sort. When it changes the list starts from the top again. */
  viewKey: string;
  /** Called while a lead is open, so the panel follows the arrows. */
  onFollow: (id: string) => void;
}

function scrollToRow(scroller: HTMLElement, index: number, rowHeight: number): void {
  const headerHeight = scroller.querySelector("thead")?.offsetHeight ?? 0;
  const top = index * rowHeight;
  const bottom = headerHeight + top + rowHeight;
  if (scroller.scrollTop > top) scroller.scrollTop = top;
  else if (bottom > scroller.scrollTop + scroller.clientHeight) scroller.scrollTop = bottom - scroller.clientHeight;
}

function whenRowExists(container: HTMLElement, index: number, onRow: (row: HTMLElement | null) => void, frame = 0): void {
  const item = container.querySelector<HTMLElement>(`[data-index="${index}"]`);
  const row = item?.matches("tr") ? item : item?.querySelector<HTMLElement>("button");
  if (row || frame >= MAX_FRAMES) onRow(row ?? null);
  else requestAnimationFrame(() => whenRowExists(container, index, onRow, frame + 1));
}

function focusedIndex(container: HTMLElement): number {
  const row = document.activeElement?.closest<HTMLElement>("[data-index]");
  return row && container.contains(row) ? Number(row.dataset.index) : -1;
}

function canMoveFrom(target: EventTarget | null, container: HTMLElement): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target === document.body || target.tagName === "MAIN" || container.contains(target);
}

/**
 * Up and Down move through a virtualised list of leads, from anywhere on the page that has no use
 * for those keys. The focused row is the cursor, so Enter opens it.
 */
export function useRowKeys({ leads, selectedId, rowHeight, viewKey, onFollow }: RowKeysOptions) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  /** Where the cursor is heading while its row is still being drawn, so held keys do not lose steps. */
  const headingRef = React.useRef<number | null>(null);
  const selectedIndex = selectedId === null ? -1 : leads.findIndex((lead) => lead.id === selectedId);

  const handleKeyDown = React.useEffectEvent((event: KeyboardEvent) => {
    const container = containerRef.current;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || !container || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (!canMoveFrom(event.target, container)) return;
    const scroller = container.querySelector<HTMLElement>("[data-virtuoso-scroller]");
    if (!scroller || leads.length === 0) return;

    event.preventDefault();
    const focused = headingRef.current ?? focusedIndex(container);
    const from = focused >= 0 ? focused : selectedIndex;
    const next = Math.min(leads.length - 1, Math.max(0, from + step));
    scrollToRow(scroller, next, rowHeight);
    headingRef.current = next;
    whenRowExists(container, next, (row) => {
      if (headingRef.current !== next) return;
      headingRef.current = null;
      row?.focus({ preventScroll: true });
    });
    if (selectedId !== null) onFollow(leads[next].id);
  });

  React.useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Runs before the effect below, so an open lead still ends up in view.
  React.useEffect(() => {
    const scroller = containerRef.current?.querySelector<HTMLElement>("[data-virtuoso-scroller]");
    if (scroller) scroller.scrollTop = 0;
  }, [viewKey]);

  // A link to an open lead, or a marker picked on the map, brings its row into view.
  React.useEffect(() => {
    const container = containerRef.current;
    if (!container || selectedIndex < 0) return;
    const frame = requestAnimationFrame(() => {
      const scroller = container.querySelector<HTMLElement>("[data-virtuoso-scroller]");
      if (scroller) scrollToRow(scroller, selectedIndex, rowHeight);
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedIndex, rowHeight, viewKey]);

  return containerRef;
}
