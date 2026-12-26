"use client";

import * as React from "react";
import { Drawer as BaseDrawer } from "@base-ui/react/drawer";
import { X } from "lucide-react";
import { cn } from "./cn";
import { useBreakpoint } from "./use-media-query";

export type DrawerSide = "right" | "left" | "bottom";

const DrawerSideContext = React.createContext<DrawerSide>("right");

const SWIPE_DIRECTION = { right: "right", left: "left", bottom: "down" } as const;

export interface DrawerProps extends Omit<React.ComponentProps<typeof BaseDrawer.Root>, "swipeDirection"> {
  /** Edge it slides from on tablets and desktops. On phones a `right` drawer becomes a bottom sheet. */
  side?: "right" | "left";
}

/**
 * A panel that lies over the page. From the side on wide screens, a bottom sheet with a drag
 * handle on phones (a `left` drawer stays on the left: it is the navigation). Swipe to dismiss.
 */
export function Drawer({ side = "right", ...props }: DrawerProps) {
  const isWide = useBreakpoint("sm");
  const effectiveSide: DrawerSide = side === "right" && !isWide ? "bottom" : side;
  return (
    <DrawerSideContext.Provider value={effectiveSide}>
      <BaseDrawer.Root swipeDirection={SWIPE_DIRECTION[effectiveSide]} {...props} />
    </DrawerSideContext.Provider>
  );
}

export const DrawerTrigger = BaseDrawer.Trigger;
export const DrawerClose = BaseDrawer.Close;

const drawerBackdrop = cn(
  "fixed inset-0 z-50 bg-overlay opacity-[calc(1-var(--drawer-swipe-progress))]",
  "transition-opacity duration-slow ease-drawer data-swiping:duration-0",
  "data-starting-style:opacity-0 data-ending-style:opacity-0",
  "data-ending-style:duration-[calc(var(--drawer-swipe-strength)*300ms)]",
  "supports-[-webkit-touch-callout:none]:absolute",
);

const popupBase = cn(
  "flex flex-col bg-pop text-fg shadow-modal outline-none touch-auto",
  "transition-transform duration-slow ease-drawer data-swiping:select-none data-swiping:duration-0",
  "data-ending-style:duration-[calc(var(--drawer-swipe-strength)*300ms)]",
  "motion-reduce:transition-opacity motion-reduce:data-starting-style:opacity-0 motion-reduce:data-ending-style:opacity-0",
);

const VIEWPORT_CLASS: Record<DrawerSide, string> = {
  right: "justify-end",
  left: "justify-start",
  bottom: "items-end",
};

const POPUP_CLASS: Record<DrawerSide, string> = {
  right: cn(
    "h-full w-(--drawer-w) max-w-[calc(100vw-3rem)] rounded-l-modal",
    "[transform:translateX(var(--drawer-swipe-movement-x))]",
    "data-starting-style:[transform:translateX(100%)] data-ending-style:[transform:translateX(100%)]",
  ),
  left: cn(
    "h-full w-(--drawer-w) max-w-[calc(100vw-3rem)] rounded-r-modal",
    "[transform:translateX(var(--drawer-swipe-movement-x))]",
    "data-starting-style:[transform:translateX(-100%)] data-ending-style:[transform:translateX(-100%)]",
  ),
  bottom: cn(
    "max-h-[88dvh] w-full rounded-t-modal pb-[env(safe-area-inset-bottom)]",
    "[transform:translateY(var(--drawer-swipe-movement-y))]",
    "data-starting-style:[transform:translateY(100%)] data-ending-style:[transform:translateY(100%)]",
  ),
};

const DEFAULT_DRAWER_WIDTH = 420;

export interface DrawerContentProps extends Omit<React.ComponentProps<typeof BaseDrawer.Popup>, "title" | "style"> {
  /** Required for screen readers. Pass `hideHeader` to keep it out of sight. */
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Sticks to the bottom of the panel. */
  footer?: React.ReactNode;
  /** Width in pixels when it opens from a side. */
  width?: number;
  /** Renders the title for screen readers only and drops the close button (navigation drawers). */
  hideHeader?: boolean;
  /** Removes the body padding, for lists and navigation that run edge to edge. */
  flush?: boolean;
}

export function DrawerContent({
  title,
  description,
  footer,
  width = DEFAULT_DRAWER_WIDTH,
  hideHeader = false,
  flush = false,
  className,
  children,
  ...props
}: DrawerContentProps) {
  const side = React.useContext(DrawerSideContext);
  return (
    <BaseDrawer.Portal>
      <BaseDrawer.Backdrop className={drawerBackdrop} />
      <BaseDrawer.Viewport className={cn("fixed inset-0 z-50 flex", VIEWPORT_CLASS[side])}>
        <BaseDrawer.Popup
          data-side={side}
          className={cn(popupBase, POPUP_CLASS[side], className)}
          style={{ "--drawer-w": `${width}px` } as React.CSSProperties}
          {...props}
        >
          {side === "bottom" ? (
            <div aria-hidden className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-fill-2" />
          ) : null}
          <BaseDrawer.Content className="flex min-h-0 flex-1 flex-col">
            {hideHeader ? (
              <BaseDrawer.Title className="sr-only">{title}</BaseDrawer.Title>
            ) : (
              <header className={cn("flex items-start gap-4 px-5 pb-2", side === "bottom" ? "pt-3" : "pt-4")}>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <BaseDrawer.Title className="text-title font-semibold text-fg">{title}</BaseDrawer.Title>
                  {description ? (
                    <BaseDrawer.Description className="text-small text-fg-2">{description}</BaseDrawer.Description>
                  ) : null}
                </div>
                <BaseDrawer.Close
                  aria-label="Close"
                  className="touch-target focus-ring -mr-1.5 flex size-7 shrink-0 items-center justify-center rounded-control text-fg-3 transition-colors duration-quick hover:bg-hover hover:text-fg active:bg-press"
                >
                  <X className="size-4" aria-hidden />
                </BaseDrawer.Close>
              </header>
            )}
            <div className={cn("relative min-h-0 flex-1 overflow-y-auto overscroll-contain", flush ? null : "px-5 py-3")}>
              {children}
            </div>
            {footer ? <footer className="flex shrink-0 justify-end gap-2 px-5 pt-2 pb-4">{footer}</footer> : null}
          </BaseDrawer.Content>
        </BaseDrawer.Popup>
      </BaseDrawer.Viewport>
    </BaseDrawer.Portal>
  );
}
