"use client";

import * as React from "react";
import { Button, type ButtonProps } from "./button";
import { Tooltip, type TooltipProps } from "./tooltip";

export interface IconButtonProps extends Omit<ButtonProps, "iconOnly" | "children" | "leadingIcon" | "trailingIcon"> {
  /** Names the action. Used as the accessible name and the tooltip text. */
  label: string;
  /** The icon, usually a lucide icon at stroke width 1.5. */
  children: React.ReactNode;
  /** Keys shown in the tooltip, for example `["⌘", "B"]`. */
  shortcut?: string[];
  tooltipSide?: TooltipProps["side"];
  /** Hide the tooltip, for example when a visible label already sits beside the button. */
  hideTooltip?: boolean;
}

/** A square icon-only button that always carries a name and a tooltip. */
export function IconButton({
  label,
  shortcut,
  tooltipSide = "top",
  hideTooltip = false,
  variant = "ghost",
  children,
  ...props
}: IconButtonProps) {
  return (
    <Tooltip content={hideTooltip ? null : label} shortcut={shortcut} side={tooltipSide}>
      <Button aria-label={label} variant={variant} iconOnly {...props}>
        {children}
      </Button>
    </Tooltip>
  );
}
