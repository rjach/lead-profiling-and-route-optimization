"use client";

import * as React from "react";
import { Radio as BaseRadio } from "@base-ui/react/radio";
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";
import { cn } from "./cn";

export interface SegmentedOption<Value extends string = string> {
  value: Value;
  label: React.ReactNode;
  /** Icon before the label. */
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface SegmentedControlProps<Value extends string = string> {
  options: readonly SegmentedOption<Value>[];
  value: Value;
  onValueChange: (value: Value) => void;
  /** Names the control for screen readers, for example "Calendar view". */
  "aria-label": string;
  size?: "sm" | "md";
  /** Stretches to the container width. */
  fullWidth?: boolean;
  disabled?: boolean;
  className?: string;
}

/**
 * Switches between 2 to 5 views of the same data. Segments share one width so the thumb
 * can slide with a transform alone.
 */
export function SegmentedControl<Value extends string = string>({
  options,
  value,
  onValueChange,
  size = "md",
  fullWidth = false,
  disabled,
  className,
  "aria-label": ariaLabel,
}: SegmentedControlProps<Value>) {
  const activeIndex = Math.max(0, options.findIndex((option) => option.value === value));
  return (
    <BaseRadioGroup
      value={value}
      onValueChange={(next) => onValueChange(next as Value)}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cn(
        "relative isolate grid auto-cols-fr grid-flow-col rounded-control bg-fill p-0.5",
        fullWidth ? "w-full" : "w-fit",
        className,
      )}
    >
      <span
        aria-hidden
        className="motion-move absolute inset-y-0.5 left-0.5 -z-10 rounded-inner bg-surface shadow-thumb transition-transform duration-fast ease-out dark:bg-fill-2"
        style={{
          width: `calc((100% - 4px) / ${options.length})`,
          transform: `translateX(${activeIndex * 100}%)`,
        }}
      />
      {options.map((option) => (
        <BaseRadio.Root
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          className={cn(
            "focus-ring flex items-center justify-center gap-1.5 rounded-inner px-3 font-medium whitespace-nowrap text-fg-2 transition-colors duration-quick max-md:h-10",
            size === "md" ? "h-8 text-small" : "h-6 px-2 text-caption",
            "hover:not-data-disabled:text-fg data-checked:text-fg data-disabled:cursor-not-allowed data-disabled:text-fg-disabled",
            "[&_svg]:size-4 [&_svg]:shrink-0",
          )}
        >
          {option.icon}
          {option.label}
        </BaseRadio.Root>
      ))}
    </BaseRadioGroup>
  );
}
