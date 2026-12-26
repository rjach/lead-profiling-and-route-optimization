"use client";

import * as React from "react";

const subscribeNever = () => () => {};
const APPLE_PLATFORM = /Mac|iPhone|iPad|iPod/i;

/**
 * The modifier to show in shortcut hints: ⌘ on Apple devices, Ctrl elsewhere.
 * The server renders ⌘ and other platforms correct it after hydration.
 */
export function useModKey(): string {
  return React.useSyncExternalStore(
    subscribeNever,
    () => (APPLE_PLATFORM.test(navigator.platform || navigator.userAgent) ? "⌘" : "Ctrl"),
    () => "⌘",
  );
}
