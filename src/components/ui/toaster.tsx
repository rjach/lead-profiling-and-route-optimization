"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Toaster as SonnerToaster, toast } from "sonner";

const TOAST_DURATION_MS = 4500;
/** Toasts with an action stay longer so there is time to reach it. */
const UNDO_DURATION_MS = 8000;
const MAX_VISIBLE_TOASTS = 3;

/** Mount once in the root layout. Follows the site theme, not the OS. */
export function Toaster() {
  const { resolvedTheme } = useTheme();
  return (
    <SonnerToaster
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      position="bottom-right"
      visibleToasts={MAX_VISIBLE_TOASTS}
      duration={TOAST_DURATION_MS}
      gap={8}
      offset={16}
      mobileOffset={12}
    />
  );
}

export interface UndoToastOptions {
  /** Second line with detail. */
  description?: React.ReactNode;
  /** Reverses the action. */
  onUndo: () => void;
}

/**
 * Confirms a reversible action and offers Undo, instead of asking before it happens.
 *
 * @param message - Past tense and specific: "Visit removed from Tuesday"
 * @param options - The undo handler and an optional description
 * @returns The toast id
 */
export function toastUndo(message: React.ReactNode, { description, onUndo }: UndoToastOptions) {
  return toast(message, {
    description,
    duration: UNDO_DURATION_MS,
    action: { label: "Undo", onClick: onUndo },
  });
}

export { toast };
