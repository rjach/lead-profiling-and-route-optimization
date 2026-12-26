"use client";

import * as React from "react";
import { Menu as BaseMenu } from "@base-ui/react/menu";
import { cn } from "./cn";
import { popupItem, popupSurface } from "./control";
import { Kbd } from "./kbd";

export const Menu = BaseMenu.Root;
export const MenuTrigger = BaseMenu.Trigger;

export interface MenuContentProps extends React.ComponentProps<typeof BaseMenu.Popup> {
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  sideOffset?: number;
}

/** The dropdown surface. Arrows, Home, End, type-ahead, Enter and Escape are handled by Base UI. */
export function MenuContent({ side = "bottom", align = "start", sideOffset = 6, className, ...props }: MenuContentProps) {
  return (
    <BaseMenu.Portal>
      <BaseMenu.Positioner side={side} align={align} sideOffset={sideOffset} className="z-60 outline-none">
        <BaseMenu.Popup
          className={cn(popupSurface, "max-h-(--available-height) min-w-48 overflow-y-auto overscroll-contain p-1", className)}
          {...props}
        />
      </BaseMenu.Positioner>
    </BaseMenu.Portal>
  );
}

export interface MenuItemProps extends React.ComponentProps<typeof BaseMenu.Item> {
  /** Leading icon. Give every item in a group an icon, or none. */
  icon?: React.ReactNode;
  /** Keys shown at the right, for example `["⌘", "D"]`. */
  shortcut?: string[];
  /** `danger` is for the destructive item: last in the menu, after a separator. */
  tone?: "default" | "danger";
}

export function MenuItem({ icon, shortcut, tone = "default", className, children, ...props }: MenuItemProps) {
  return (
    <BaseMenu.Item
      className={cn(
        popupItem,
        tone === "danger" && "text-danger-text data-highlighted:bg-danger-subtle",
        className,
      )}
      {...props}
    >
      {icon ? (
        <span className={cn("flex shrink-0 items-center [&_svg]:size-4", tone === "danger" ? "text-danger-text" : "text-fg-2")}>
          {icon}
        </span>
      ) : null}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {shortcut ? (
        <span className="ml-4 flex shrink-0 items-center gap-0.5">
          {shortcut.map((key) => (
            <Kbd key={key}>{key}</Kbd>
          ))}
        </span>
      ) : null}
    </BaseMenu.Item>
  );
}

/** The one rule a menu may carry: between ordinary items and the destructive one. */
export function MenuSeparator({ className, ...props }: React.ComponentProps<typeof BaseMenu.Separator>) {
  return <BaseMenu.Separator className={cn("mx-2 my-1 h-px bg-line", className)} {...props} />;
}

export interface MenuGroupProps extends React.ComponentProps<typeof BaseMenu.Group> {
  /** Small heading above the group's items. */
  label: React.ReactNode;
}

export function MenuGroup({ label, children, ...props }: MenuGroupProps) {
  return (
    <BaseMenu.Group {...props}>
      <BaseMenu.GroupLabel className="px-2 pt-2 pb-1 text-caption font-medium text-fg-3">{label}</BaseMenu.GroupLabel>
      {children}
    </BaseMenu.Group>
  );
}
