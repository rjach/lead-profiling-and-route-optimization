"use client";

import { create } from "zustand";

type FocusState = {
  /** The sample stop pointed at in the map or the timeline, so the other one lights it too. */
  focusedId: string | null;
  setFocusedId: (id: string | null) => void;
};

export const useStopFocus = create<FocusState>((set) => ({
  focusedId: null,
  setFocusedId: (focusedId) => set({ focusedId }),
}));

/** Pointer and keyboard handlers that focus a stop while hovered or focused. */
export function focusHandlers(id: string, setFocusedId: (id: string | null) => void) {
  return {
    onPointerEnter: () => setFocusedId(id),
    onPointerLeave: () => setFocusedId(null),
    onFocus: () => setFocusedId(id),
    onBlur: () => setFocusedId(null),
  };
}
