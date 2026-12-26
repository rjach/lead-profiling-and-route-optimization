"use client";

import * as React from "react";
import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import { cn } from "./cn";
import { Kbd } from "./kbd";

const FIRST_TOOLTIP_DELAY_MS = 400;
/** After one tooltip closes, neighbours open instantly for this long. */
const INSTANT_WINDOW_MS = 500;

/** Wrap the app once. Gives the delay on the first tooltip and none on the ones after it. */
export function TooltipProvider({ children }: { children: React.ReactNode }) {
  return (
    <BaseTooltip.Provider delay={FIRST_TOOLTIP_DELAY_MS} closeDelay={0} timeout={INSTANT_WINDOW_MS}>
      {children}
    </BaseTooltip.Provider>
  );
}

export interface TooltipProps {
  /** Text shown in the tooltip. A falsy value renders the child alone. */
  content: React.ReactNode;
  /** Keys shown after the text, for example `["⌘", "K"]`. */
  shortcut?: string[];
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  sideOffset?: number;
  /** Turns the tooltip off without unmounting the trigger. */
  disabled?: boolean;
  /** The trigger element. Must accept a ref and DOM props. */
  children: React.ReactElement<Record<string, unknown>>;
}

/** A hint for icon-only buttons and truncated text. Never put essential information in it. */
export function Tooltip({
  content,
  shortcut,
  side = "top",
  align = "center",
  sideOffset = 6,
  disabled,
  children,
}: TooltipProps) {
  if (!content) return children;
  return (
    <BaseTooltip.Root disabled={disabled}>
      <BaseTooltip.Trigger render={children} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner side={side} align={align} sideOffset={sideOffset} className="z-70">
          <BaseTooltip.Popup
            className={cn(
              "flex max-w-60 items-center gap-2 rounded-inner bg-tooltip px-2 py-1 text-caption font-medium text-tooltip-fg shadow-xs",
              "origin-(--transform-origin) transition-[opacity,transform] duration-quick ease-out",
              "data-starting-style:scale-[0.98] data-starting-style:opacity-0",
              "data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-ending-style:duration-micro",
              "data-instant:transition-none",
            )}
          >
            {content}
            {shortcut ? (
              <span className="flex items-center gap-0.5">
                {shortcut.map((key) => (
                  <Kbd key={key} tone="inverse">
                    {key}
                  </Kbd>
                ))}
              </span>
            ) : null}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
