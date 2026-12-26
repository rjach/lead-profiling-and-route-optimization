"use client";

import * as React from "react";
import { Field as BaseField } from "@base-ui/react/field";
import { cn } from "./cn";

/** What a `Field` tells custom controls that Base UI does not wire up by itself (the date picker). */
export interface FieldContextValue {
  labelId: string;
  messageId: string | undefined;
  invalid: boolean;
}

const FieldContext = React.createContext<FieldContextValue | null>(null);

/** Read by controls that are not Base UI form parts so they can point at the label and message. */
export function useFieldContext(): FieldContextValue | null {
  return React.useContext(FieldContext);
}

export interface FieldProps extends Omit<React.ComponentProps<typeof BaseField.Root>, "className" | "children"> {
  /** Visible label. Every input needs one. */
  label: React.ReactNode;
  /** Shows "Optional" after the label. Mark the few optional fields, not every required one. */
  optional?: boolean;
  /** Help text under the control. */
  helper?: React.ReactNode;
  /** Error text. When set it replaces the helper and marks the control invalid. */
  error?: React.ReactNode;
  /** Hides the label visually but keeps it for screen readers (search boxes in toolbars). */
  hideLabel?: boolean;
  className?: string;
  /** The control: `Input`, `Textarea`, `Select`, `Combobox`, `NumberField`, `DatePicker`. */
  children: React.ReactNode;
}

/**
 * Label, control, helper and error in one column. The label, the description and the error are
 * linked to the control with `for`, `aria-describedby` and `aria-invalid` by Base UI.
 */
export function Field({
  label,
  optional = false,
  helper,
  error,
  hideLabel = false,
  className,
  children,
  ...props
}: FieldProps) {
  const hasError = Boolean(error);
  const id = React.useId();
  const labelId = `${id}-label`;
  const messageId = hasError || helper ? `${id}-message` : undefined;
  const context = React.useMemo(() => ({ labelId, messageId, invalid: hasError }), [labelId, messageId, hasError]);
  return (
    <BaseField.Root invalid={hasError} className={cn("flex w-full flex-col gap-1.5", className)} {...props}>
      <BaseField.Label
        id={labelId}
        className={cn(
          "flex items-baseline gap-1.5 text-small font-medium text-fg data-disabled:text-fg-disabled",
          hideLabel && "sr-only",
        )}
      >
        {label}
        {optional ? <span className="text-caption font-normal text-fg-3">Optional</span> : null}
      </BaseField.Label>
      <FieldContext.Provider value={context}>{children}</FieldContext.Provider>
      {hasError ? (
        <BaseField.Error id={messageId} match className="text-caption text-danger-text">
          {error}
        </BaseField.Error>
      ) : helper ? (
        <BaseField.Description id={messageId} className="text-caption text-fg-3">{helper}</BaseField.Description>
      ) : null}
    </BaseField.Root>
  );
}
