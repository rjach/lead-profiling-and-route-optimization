import { cn } from "./cn";

/**
 * Shared look of every text-like control (input, textarea, select trigger, combobox, number field)
 * so they line up in a row: 36px tall on desktop, 44px with 16px text on phones (stops iOS zoom).
 */
export const controlSurface = cn(
  "w-full rounded-control border border-line-strong bg-surface text-fg shadow-control outline-none",
  "transition-[border-color,box-shadow,background-color] duration-quick",
  "hover:border-line-hover",
  "focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent/20",
  "data-focused:border-accent data-focused:ring-3 data-focused:ring-accent/20",
  "data-invalid:border-danger data-invalid:focus-visible:ring-danger/20 data-invalid:data-focused:ring-danger/20",
  "aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/20",
  "data-disabled:cursor-not-allowed data-disabled:border-line data-disabled:bg-fill data-disabled:text-fg-disabled data-disabled:shadow-none",
  "disabled:cursor-not-allowed disabled:border-line disabled:bg-fill disabled:text-fg-disabled disabled:shadow-none",
);

export const controlSize = "h-9 px-3 text-body max-md:h-11 max-md:text-title";

/** Popup surface shared by select, combobox, menu and popover. Grows from its trigger. */
export const popupSurface = cn(
  "rounded-pop bg-pop text-fg shadow-pop outline-none",
  "origin-(--transform-origin) transition-[opacity,transform] duration-quick ease-smooth-out",
  "data-starting-style:scale-[0.97] data-starting-style:opacity-0",
  "data-ending-style:scale-[0.99] data-ending-style:opacity-0",
);

/** A row inside a popup list (menu item, select option). 32px, 44px on phones. */
export const popupItem = cn(
  "relative flex min-h-8 cursor-default items-center gap-2 rounded-inner px-2 text-body text-fg outline-none select-none max-md:min-h-11",
  "data-highlighted:bg-hover data-disabled:text-fg-disabled data-disabled:pointer-events-none",
);
