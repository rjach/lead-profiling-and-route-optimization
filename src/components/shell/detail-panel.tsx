"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { IconButton } from "@/components/ui/icon-button";
import { useBreakpoint } from "@/components/ui/use-media-query";
import {
  DETAIL_WIDTH_DEFAULT,
  DETAIL_WIDTH_MAX,
  DETAIL_WIDTH_MIN,
  DETAIL_WIDTH_STORAGE_KEY,
  clampDetailWidth,
  readDetailWidth,
} from "./shell-config";
import { useShellStore } from "./shell-store";

const KEY_STEP = 16;
const KEY_STEP_LARGE = 64;

function commitDetailWidth(width: number) {
  document.documentElement.style.setProperty("--detail-w", `${width}px`);
  try {
    localStorage.setItem(DETAIL_WIDTH_STORAGE_KEY, String(width));
  } catch {
    // Storage can be blocked; the width then lasts for this visit only.
  }
}

/** The panel sits on the right, so moving left makes it wider. */
function widthAfterKey(key: string, shiftKey: boolean, width: number): number | null {
  const step = shiftKey ? KEY_STEP_LARGE : KEY_STEP;
  switch (key) {
    case "ArrowLeft":
      return clampDetailWidth(width + step);
    case "ArrowRight":
      return clampDetailWidth(width - step);
    case "Home":
      return DETAIL_WIDTH_MAX;
    case "End":
      return DETAIL_WIDTH_MIN;
    case "Enter":
      return DETAIL_WIDTH_DEFAULT;
    default:
      return null;
  }
}

/**
 * The drag edge of the docked panel. At rest it is the panel's plain 1px border; the grip shows
 * on hover, focus and while dragging. Arrow keys resize, double-click or Enter resets.
 */
function ResizeHandle() {
  const [width, setWidth] = React.useState(readDetailWidth);
  const [dragging, setDragging] = React.useState(false);
  const drag = React.useRef<{ startX: number; startWidth: number; width: number } | null>(null);

  const apply = (next: number) => {
    setWidth(next);
    commitDetailWidth(next);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || drag.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startX: event.clientX, startWidth: width, width };
    setDragging(true);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const panel = event.currentTarget.parentElement;
    if (!drag.current || !panel) return;
    const next = clampDetailWidth(drag.current.startWidth + (drag.current.startX - event.clientX));
    drag.current.width = next;
    // Written straight to the column while dragging: a CSS variable on <html> would restyle the whole page per frame.
    panel.style.width = `${next}px`;
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const finalWidth = drag.current.width;
    drag.current = null;
    setDragging(false);
    event.currentTarget.parentElement?.style.removeProperty("width");
    apply(finalWidth);
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize panel"
      aria-valuemin={DETAIL_WIDTH_MIN}
      aria-valuemax={DETAIL_WIDTH_MAX}
      aria-valuenow={width}
      tabIndex={0}
      data-dragging={dragging ? "" : undefined}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={() => apply(DETAIL_WIDTH_DEFAULT)}
      onKeyDown={(event) => {
        const next = widthAfterKey(event.key, event.shiftKey, width);
        if (next === null) return;
        event.preventDefault();
        apply(next);
      }}
      className="group/resize absolute inset-y-0 -left-1.5 z-10 w-3 cursor-col-resize touch-none outline-none"
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-0 left-[5px] w-0.5 rounded-full bg-accent opacity-0 transition-opacity duration-quick",
          "group-hover/resize:opacity-100 group-focus-visible/resize:opacity-100 group-data-dragging/resize:opacity-100",
        )}
      />
    </div>
  );
}

/** The docked column on the right of the shell. Zero width, and out of the tab order, until a panel claims it. */
export function DetailSlot() {
  const setDetailSlot = useShellStore((state) => state.setDetailSlot);
  const active = useShellStore((state) => state.activeDetailId !== null);
  return (
    <aside
      ref={setDetailSlot}
      aria-label="Details"
      hidden={!active}
      className="relative hidden w-(--detail-w) shrink-0 border-l border-line bg-bg lg:not-[[hidden]]:flex"
    >
      {active ? <ResizeHandle /> : null}
    </aside>
  );
}

export interface DetailPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Heading of the panel. */
  title: React.ReactNode;
  /** One line under the title. */
  description?: React.ReactNode;
  /** Icon buttons beside the close button. */
  actions?: React.ReactNode;
  /** Sticks to the bottom of the panel. */
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * A screen's right-hand detail panel. Render it anywhere in the screen: on wide screens its content
 * docks into the shell's right column (resizable, width remembered), on smaller ones it opens as a
 * drawer (bottom sheet on phones). Closing it folds the column away completely.
 */
export function DetailPanel({ open, onOpenChange, title, description, actions, footer, children }: DetailPanelProps) {
  const id = React.useId();
  const isDocked = useBreakpoint("lg");
  const slot = useShellStore((state) => state.detailSlot);
  const isActive = useShellStore((state) => state.activeDetailId === id);
  const claimDetail = useShellStore((state) => state.claimDetail);
  const releaseDetail = useShellStore((state) => state.releaseDetail);

  // The claim is dropped in cleanup, which also runs when the route is hidden but kept alive,
  // so a panel never lingers over another screen.
  React.useLayoutEffect(() => {
    if (!open) return;
    claimDetail(id);
    return () => releaseDetail(id);
  }, [open, id, claimDetail, releaseDetail]);

  if (!isDocked) {
    return (
      <Drawer open={open && isActive} onOpenChange={onOpenChange}>
        <DrawerContent title={title} description={description} footer={footer}>
          {children}
        </DrawerContent>
      </Drawer>
    );
  }
  if (!open || !isActive || !slot) return null;

  return createPortal(
    <section
      aria-labelledby={`${id}-title`}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        onOpenChange(false);
      }}
      className="motion-move flex min-w-0 flex-1 flex-col transition-[opacity,translate,filter] duration-fast ease-smooth-out starting:translate-x-2 starting:opacity-0 starting:blur-[2px]"
    >
      <header className="flex h-(--topbar-h) shrink-0 items-center gap-2 pr-3 pl-5">
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 id={`${id}-title`} className="truncate text-body font-semibold text-fg">
            {title}
          </h2>
          {description ? <p className="truncate text-caption text-fg-3">{description}</p> : null}
        </div>
        {actions}
        <IconButton label="Close panel" shortcut={["Esc"]} size="sm" onClick={() => onOpenChange(false)}>
          <X aria-hidden />
        </IconButton>
      </header>
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-6">{children}</div>
      {footer ? <footer className="flex shrink-0 justify-end gap-2 px-5 py-3">{footer}</footer> : null}
    </section>,
    slot,
  );
}
