"use client";

import { create } from "zustand";
import { readSidebarCollapsed, writeSidebarCollapsed } from "./shell-config";

interface ShellState {
  /** Desktop sidebar folded to the icon rail. The html `data-sidebar` attribute is the visual source of truth. */
  sidebarCollapsed: boolean;
  /** Navigation drawer on phones. */
  mobileNavOpen: boolean;
  paletteOpen: boolean;
  /** DOM node of the docked right-hand column, where the active `DetailPanel` renders. */
  detailSlot: HTMLElement | null;
  /** Id of the `DetailPanel` that currently owns the column. The last one opened wins. */
  activeDetailId: string | null;
  syncSidebarFromDocument: () => void;
  setSidebarCollapsed: (collapsed: boolean, options?: { instant?: boolean }) => void;
  toggleSidebar: (options?: { instant?: boolean }) => void;
  setMobileNavOpen: (open: boolean) => void;
  setPaletteOpen: (open: boolean) => void;
  setDetailSlot: (element: HTMLElement | null) => void;
  claimDetail: (id: string) => void;
  releaseDetail: (id: string) => void;
}

const INSTANT_ATTRIBUTE = "data-shell-instant";

function applySidebarAttribute(collapsed: boolean, instant: boolean) {
  const root = document.documentElement;
  if (instant) {
    // Keyboard toggles skip the width animation: the result should not lag the key press.
    root.setAttribute(INSTANT_ATTRIBUTE, "");
    requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute(INSTANT_ATTRIBUTE)));
  }
  if (collapsed) root.setAttribute("data-sidebar", "rail");
  else root.removeAttribute("data-sidebar");
}

export const useShellStore = create<ShellState>((set, get) => ({
  sidebarCollapsed: false,
  mobileNavOpen: false,
  paletteOpen: false,
  detailSlot: null,
  activeDetailId: null,
  syncSidebarFromDocument: () => {
    const collapsed = readSidebarCollapsed();
    // React drops attributes it does not manage on <html> when it remounts in development.
    applySidebarAttribute(collapsed, true);
    set({ sidebarCollapsed: collapsed });
  },
  setSidebarCollapsed: (collapsed, options) => {
    applySidebarAttribute(collapsed, options?.instant ?? false);
    writeSidebarCollapsed(collapsed);
    set({ sidebarCollapsed: collapsed });
  },
  toggleSidebar: (options) => get().setSidebarCollapsed(!get().sidebarCollapsed, options),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  setPaletteOpen: (open) => set({ paletteOpen: open }),
  setDetailSlot: (element) => set({ detailSlot: element }),
  claimDetail: (id) => set({ activeDetailId: id }),
  releaseDetail: (id) => {
    if (get().activeDetailId === id) set({ activeDetailId: null });
  },
}));

/** Opens the command palette from anywhere, for example a "Search" button on a screen. */
export function openCommandPalette(): void {
  useShellStore.getState().setPaletteOpen(true);
}
