"use client";

import * as React from "react";
import { AlertDialog as BaseAlertDialog } from "@base-ui/react/alert-dialog";
import { Button } from "./button";
import { cn } from "./cn";
import { dialogPopup, overlayBackdrop } from "./dialog";

export interface AlertDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Element that opens the dialog. Omit when the dialog is controlled with `open`. */
  trigger?: React.ReactElement<Record<string, unknown>>;
  /** A question that names the thing: "Delete the plan for 14 July?" */
  title: React.ReactNode;
  /** Says exactly what will be lost. */
  description: React.ReactNode;
  /** Repeats the verb from the title: "Delete plan". Never "Confirm" or "OK". */
  confirmLabel: string;
  cancelLabel?: string;
  /** `danger` paints the confirm button red. Use `default` for confirmations that lose nothing. */
  tone?: "danger" | "default";
  /** Runs on confirm. If it returns a promise the button shows a spinner until it settles, then the dialog closes. */
  onConfirm: () => void | Promise<void>;
}

/**
 * Confirmation for an action that cannot be undone. Prefer a toast with Undo when the action
 * can be reversed. A click outside does not close it; Escape and Cancel do.
 */
export function AlertDialog({
  open: openProp,
  onOpenChange,
  trigger,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "danger",
  onConfirm,
}: AlertDialogProps) {
  const [openState, setOpenState] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const open = openProp ?? openState;

  const setOpen = (next: boolean) => {
    if (pending) return;
    setOpenState(next);
    onOpenChange?.(next);
  };

  const handleConfirm = async () => {
    if (pending) return;
    setPending(true);
    try {
      await onConfirm();
      setOpenState(false);
      onOpenChange?.(false);
    } finally {
      setPending(false);
    }
  };

  return (
    <BaseAlertDialog.Root open={open} onOpenChange={setOpen}>
      {trigger ? <BaseAlertDialog.Trigger render={trigger} /> : null}
      <BaseAlertDialog.Portal>
        <BaseAlertDialog.Backdrop className={overlayBackdrop} />
        <BaseAlertDialog.Popup className={cn(dialogPopup, "sm:w-[26rem]")}>
          <div className="flex flex-col gap-1.5 px-6 pt-5">
            <BaseAlertDialog.Title className="text-title font-semibold text-fg">{title}</BaseAlertDialog.Title>
            <BaseAlertDialog.Description className="text-body text-fg-2">{description}</BaseAlertDialog.Description>
          </div>
          <div className="flex flex-col-reverse gap-2 px-6 pt-6 pb-5 sm:flex-row sm:justify-end">
            <BaseAlertDialog.Close render={<Button variant="secondary" disabled={pending} />}>
              {cancelLabel}
            </BaseAlertDialog.Close>
            <Button variant={tone === "danger" ? "danger" : "primary"} loading={pending} onClick={handleConfirm}>
              {confirmLabel}
            </Button>
          </div>
        </BaseAlertDialog.Popup>
      </BaseAlertDialog.Portal>
    </BaseAlertDialog.Root>
  );
}
