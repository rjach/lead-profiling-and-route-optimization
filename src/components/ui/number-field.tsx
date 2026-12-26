"use client";

import * as React from "react";
import { NumberField as BaseNumberField } from "@base-ui/react/number-field";
import { Minus, Plus } from "lucide-react";
import { cn } from "./cn";
import { controlSurface } from "./control";

export interface NumberFieldProps
  extends Omit<React.ComponentProps<typeof BaseNumberField.Root>, "className" | "children"> {
  className?: string;
  placeholder?: string;
  /** Short unit after the number, for example "km" or "min". */
  unit?: string;
  /** Marks the field invalid when it is used outside a `Field`. */
  invalid?: boolean;
  /** Accessible names of the stepper buttons. */
  decrementLabel?: string;
  incrementLabel?: string;
}

const stepperClass = cn(
  "flex w-8 shrink-0 items-center justify-center text-fg-2 outline-none transition-colors duration-quick max-md:w-11",
  "hover:not-data-disabled:bg-hover hover:not-data-disabled:text-fg active:not-data-disabled:bg-press",
  "focus-visible:bg-hover focus-visible:text-fg data-disabled:text-fg-disabled data-disabled:cursor-not-allowed",
);

/** Number input with its own steppers. Arrow keys step, Shift steps by `largeStep`. */
export function NumberField({
  className,
  placeholder,
  unit,
  invalid,
  decrementLabel = "Decrease",
  incrementLabel = "Increase",
  ...props
}: NumberFieldProps) {
  return (
    <BaseNumberField.Root className={cn("w-full", className)} {...props}>
      <BaseNumberField.Group
        data-invalid={invalid ? "" : undefined}
        className={cn(
          controlSurface,
          "flex h-9 items-stretch overflow-hidden max-md:h-11",
          "has-[input:focus-visible]:border-accent has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-accent/20",
          "has-[input[aria-invalid=true]]:border-danger has-[input[aria-invalid=true]:focus-visible]:ring-danger/20",
        )}
      >
        <BaseNumberField.Decrement aria-label={decrementLabel} className={cn(stepperClass, "border-r border-line")}>
          <Minus className="size-3.5" aria-hidden />
        </BaseNumberField.Decrement>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-1 px-2">
          <BaseNumberField.Input
            placeholder={placeholder}
            aria-invalid={invalid || undefined}
            className="w-full min-w-0 bg-transparent text-center font-mono text-body text-fg tabular outline-none placeholder:font-sans max-md:text-title data-disabled:text-fg-disabled"
          />
          {unit ? <span className="shrink-0 pr-1 text-small text-fg-3">{unit}</span> : null}
        </div>
        <BaseNumberField.Increment aria-label={incrementLabel} className={cn(stepperClass, "border-l border-line")}>
          <Plus className="size-3.5" aria-hidden />
        </BaseNumberField.Increment>
      </BaseNumberField.Group>
    </BaseNumberField.Root>
  );
}
