"use client";

import * as React from "react";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { cn } from "./cn";

export const Dialog = BaseDialog.Root;
export const DialogTrigger = BaseDialog.Trigger;
export const DialogClose = BaseDialog.Close;

const SIZE_CLASS = {
  sm: "sm:w-[26rem]",
  md: "sm:w-[36rem]",
  lg: "sm:w-[52rem]",
} as const;

export const overlayBackdrop = cn(
  "fixed inset-0 z-50 bg-overlay transition-opacity duration-fast ease-out",
  "data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-quick",
  "supports-[-webkit-touch-callout:none]:absolute",
);

/**
 * Popup shell shared by Dialog and AlertDialog. Centred on desktop and scales from the centre;
 * on phones it is anchored to the bottom edge like a sheet.
 */
export const dialogPopup = cn(
  "fixed z-50 flex max-h-[85dvh] flex-col bg-pop text-fg shadow-modal outline-none",
  "inset-x-0 bottom-0 w-full rounded-t-modal pb-[env(safe-area-inset-bottom)]",
  "sm:inset-0 sm:m-auto sm:h-fit sm:max-w-[calc(100vw-2rem)] sm:rounded-modal sm:pb-0",
  "transition-[opacity,transform] duration-fast ease-smooth-out",
  "data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-quick",
  "max-sm:data-starting-style:translate-y-6 max-sm:data-ending-style:translate-y-6",
  "sm:data-starting-style:scale-[0.96] sm:data-ending-style:scale-[0.96]",
);

export interface DialogContentProps extends Omit<React.ComponentProps<typeof BaseDialog.Popup>, "title"> {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Buttons, right-aligned. Put Cancel first and the one primary action last. */
  footer?: React.ReactNode;
  size?: keyof typeof SIZE_CLASS;
  /** Hide the corner close button when the footer already has a clear way out. */
  hideClose?: boolean;
}

/** Short focused forms and details. Escape and a click outside close it; focus returns to the trigger. */
export function DialogContent({
  title,
  description,
  footer,
  size = "sm",
  hideClose = false,
  className,
  children,
  ...props
}: DialogContentProps) {
  return (
    <BaseDialog.Portal>
      <BaseDialog.Backdrop className={overlayBackdrop} />
      <BaseDialog.Popup className={cn(dialogPopup, SIZE_CLASS[size], className)} {...props}>
        <header className="flex items-start gap-4 px-6 pt-5 pb-1">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <BaseDialog.Title className="text-title font-semibold text-fg">{title}</BaseDialog.Title>
            {description ? (
              <BaseDialog.Description className="text-body text-fg-2">{description}</BaseDialog.Description>
            ) : null}
          </div>
          {hideClose ? null : (
            <BaseDialog.Close
              aria-label="Close"
              className="touch-target focus-ring -mt-1 -mr-2 flex size-7 shrink-0 items-center justify-center rounded-control text-fg-3 transition-colors duration-quick hover:bg-hover hover:text-fg active:bg-press"
            >
              <X className="size-4" aria-hidden />
            </BaseDialog.Close>
          )}
        </header>
        {children ? <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-4">{children}</div> : null}
        {footer ? (
          <footer className="flex flex-col-reverse gap-2 px-6 pt-2 pb-5 sm:flex-row sm:justify-end">{footer}</footer>
        ) : (
          <div className="h-2" />
        )}
      </BaseDialog.Popup>
    </BaseDialog.Portal>
  );
}
