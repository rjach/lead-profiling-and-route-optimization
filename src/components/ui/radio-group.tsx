"use client";

import * as React from "react";
import { Radio as BaseRadio } from "@base-ui/react/radio";
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";
import { cn } from "./cn";

export interface RadioOption<Value extends string = string> {
  value: Value;
  label: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
}

export interface RadioGroupProps<Value extends string = string> {
  options: readonly RadioOption<Value>[];
  value?: Value;
  defaultValue?: Value;
  onValueChange?: (value: Value) => void;
  /** Names the group for screen readers when no visible legend is linked. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  orientation?: "vertical" | "horizontal";
  disabled?: boolean;
  name?: string;
  className?: string;
}

/** One choice out of a few visible options. Arrow keys move and select. */
export function RadioGroup<Value extends string = string>({
  options,
  value,
  defaultValue,
  onValueChange,
  orientation = "vertical",
  disabled,
  name,
  className,
  ...aria
}: RadioGroupProps<Value>) {
  return (
    <BaseRadioGroup
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => onValueChange?.(next as Value)}
      disabled={disabled}
      name={name}
      className={cn("flex", orientation === "vertical" ? "flex-col gap-2" : "flex-wrap gap-x-5 gap-y-2", className)}
      {...aria}
    >
      {options.map((option) => (
        <label
          key={option.value}
          className="flex w-fit items-start gap-2 text-body text-fg has-data-disabled:text-fg-disabled max-md:min-h-11 max-md:items-center"
        >
          <BaseRadio.Root
            value={option.value}
            disabled={option.disabled}
            className={cn(
              "touch-target focus-ring mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface shadow-control",
              "transition-[background-color,border-color,box-shadow] duration-quick",
              "hover:not-data-disabled:border-line-hover",
              "data-checked:border-transparent data-checked:bg-accent data-checked:shadow-edge",
              "data-disabled:cursor-not-allowed data-disabled:opacity-50",
            )}
          >
            <BaseRadio.Indicator
              keepMounted
              className="size-1.5 rounded-full bg-accent-fg transition-[scale,opacity] duration-quick ease-out data-unchecked:scale-50 data-unchecked:opacity-0"
            />
          </BaseRadio.Root>
          <span className="flex flex-col">
            {option.label}
            {option.description ? <span className="text-small text-fg-3">{option.description}</span> : null}
          </span>
        </label>
      ))}
    </BaseRadioGroup>
  );
}
