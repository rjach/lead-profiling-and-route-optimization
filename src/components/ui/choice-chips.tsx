"use client";

import * as React from "react";
import { Radio as BaseRadio } from "@base-ui/react/radio";
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";
import { cn } from "./cn";

export interface ChoiceChipOption<Value extends string = string> {
  value: Value;
  label: React.ReactNode;
  /** A short tag after the label, like "Suggested". Read aloud with it. */
  tag?: React.ReactNode;
  disabled?: boolean;
}

export interface ChoiceChipsProps<Value extends string = string> {
  options: readonly ChoiceChipOption<Value>[];
  /** The chosen value, or null while nothing is chosen. */
  value: Value | null;
  onValueChange: (value: Value) => void;
  /** Names the group for screen readers when no visible label points at it. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
}

/**
 * One choice from a handful that read better as words than as a menu, such as the kind of office or
 * what it sells. Arrow keys move between the chips. For many yes or no picks use `Checkbox` instead.
 */
export function ChoiceChips<Value extends string = string>({
  options,
  value,
  onValueChange,
  invalid,
  disabled,
  className,
  ...aria
}: ChoiceChipsProps<Value>) {
  return (
    <BaseRadioGroup
      value={value ?? ""}
      onValueChange={(next) => onValueChange(next as Value)}
      disabled={disabled}
      aria-invalid={invalid || undefined}
      className={cn("flex flex-wrap gap-1.5", className)}
      {...aria}
    >
      {options.map((option) => (
        <BaseRadio.Root
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          className={cn(
            "focus-ring inline-flex h-8 items-center gap-1.5 rounded-control px-2.5 text-small font-medium whitespace-nowrap max-md:h-11 max-md:px-3.5",
            "transition-[background-color,color,transform] duration-quick ease-out active:not-data-disabled:scale-[0.97]",
            "bg-fill text-fg-2 hover:not-data-disabled:bg-fill-2 hover:not-data-disabled:text-fg",
            "data-checked:bg-accent-subtle data-checked:text-accent-text",
            "data-disabled:cursor-not-allowed data-disabled:text-fg-disabled",
            invalid && "outline outline-1 outline-danger/60",
          )}
        >
          {option.label}
          {option.tag ? <span className="text-caption font-normal opacity-80">{option.tag}</span> : null}
        </BaseRadio.Root>
      ))}
    </BaseRadioGroup>
  );
}
