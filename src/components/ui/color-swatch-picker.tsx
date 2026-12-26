"use client";

import * as React from "react";
import { Radio as BaseRadio } from "@base-ui/react/radio";
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";
import { Check } from "lucide-react";
import { cn } from "./cn";
import { REP_COLORS, getRepColor, repColorVar, type RepColorId } from "./rep-colors";

export interface ColorSwatchPickerProps {
  value: RepColorId;
  onValueChange: (value: RepColorId) => void;
  /** Colours already taken by other reps. They stay pickable but show as in use. */
  usedIds?: readonly RepColorId[];
  /** Names the group, for example "Rep colour". */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  disabled?: boolean;
  className?: string;
}

/** Picks one of the curated rep colours. Arrow keys move and select; the name is shown as text. */
export function ColorSwatchPicker({
  value,
  onValueChange,
  usedIds = [],
  disabled,
  className,
  ...aria
}: ColorSwatchPickerProps) {
  const selected = getRepColor(value);
  const selectedInUse = usedIds.includes(selected.id);
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-2", className)}>
      <BaseRadioGroup
        value={value}
        onValueChange={(next) => onValueChange(next as RepColorId)}
        disabled={disabled}
        className="flex flex-wrap gap-1.5"
        {...aria}
      >
        {REP_COLORS.map((color) => (
          <BaseRadio.Root
            key={color.id}
            value={color.id}
            aria-label={usedIds.includes(color.id) ? `${color.name}, in use` : color.name}
            style={{ "--swatch": repColorVar(color.id) } as React.CSSProperties}
            className={cn(
              "touch-target relative flex size-6 items-center justify-center rounded-full bg-(--swatch) text-rep-fg outline-none",
              "shadow-[inset_0_0_0_1px_oklch(0_0_0/0.1)] transition-[scale,box-shadow] duration-quick ease-out dark:shadow-[inset_0_0_0_1px_oklch(1_0_0/0.12)]",
              "hover:not-data-disabled:scale-110 active:not-data-disabled:scale-95",
              "data-checked:shadow-[0_0_0_2px_var(--pop),0_0_0_4px_var(--swatch)]",
              "focus-visible:shadow-[0_0_0_2px_var(--pop),0_0_0_4px_var(--ring)]",
              "data-disabled:cursor-not-allowed data-disabled:opacity-40",
            )}
          >
            <BaseRadio.Indicator
              keepMounted
              className="transition-[scale,opacity] duration-quick ease-out data-unchecked:scale-75 data-unchecked:opacity-0"
            >
              <Check className="size-3.5 stroke-2!" aria-hidden />
            </BaseRadio.Indicator>
            {usedIds.includes(color.id) && color.id !== value ? (
              <span aria-hidden className="absolute -right-0.5 -bottom-0.5 size-2 rounded-full border-2 border-pop bg-fg-3" />
            ) : null}
          </BaseRadio.Root>
        ))}
      </BaseRadioGroup>
      <span className="text-small text-fg-2">
        {selected.name}
        {selectedInUse ? <span className="text-fg-3">, already used by another rep</span> : null}
      </span>
    </div>
  );
}
