"use client";

import * as React from "react";
import { Popover as BasePopover } from "@base-ui/react/popover";
import { cn } from "./cn";
import { popupSurface } from "./control";

export const Popover = BasePopover.Root;
export const PopoverTrigger = BasePopover.Trigger;
export const PopoverClose = BasePopover.Close;

export interface PopoverContentProps extends Omit<React.ComponentProps<typeof BasePopover.Popup>, "title"> {
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  sideOffset?: number;
  /** Optional heading, also the accessible name. */
  title?: React.ReactNode;
  description?: React.ReactNode;
}

/** A small floating panel that belongs to the control that opened it and grows from it. */
export function PopoverContent({
  side = "bottom",
  align = "start",
  sideOffset = 6,
  title,
  description,
  className,
  children,
  ...props
}: PopoverContentProps) {
  return (
    <BasePopover.Portal>
      <BasePopover.Positioner side={side} align={align} sideOffset={sideOffset} className="z-60 outline-none">
        <BasePopover.Popup className={cn(popupSurface, "w-72 max-w-[calc(100vw-1rem)] p-4", className)} {...props}>
          {title ? <BasePopover.Title className="text-body font-semibold text-fg">{title}</BasePopover.Title> : null}
          {description ? (
            <BasePopover.Description className="mt-0.5 text-small text-fg-2">{description}</BasePopover.Description>
          ) : null}
          {children}
        </BasePopover.Popup>
      </BasePopover.Positioner>
    </BasePopover.Portal>
  );
}
