"use client";

import * as React from "react";
import { Select as BaseSelect } from "@base-ui/react/select";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "./cn";
import { controlSize, controlSurface, popupItem, popupSurface } from "./control";

export interface SelectOption<Value extends string = string> {
  value: Value;
  label: string;
  /** Second line under the label. */
  description?: string;
  /** Icon or swatch before the label. */
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface SelectProps<Value extends string = string> {
  options: readonly SelectOption<Value>[];
  value?: Value | null;
  defaultValue?: Value | null;
  onValueChange?: (value: Value) => void;
  /** Shown while nothing is chosen. Use a real example, for example "Pick a rep". */
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  name?: string;
  size?: "sm" | "md";
  className?: string;
  /** Accessible name when there is no `Field` label around it. */
  "aria-label"?: string;
}

/** A custom single-choice dropdown. Arrow keys, type-ahead, Enter and Escape all work. */
export function Select<Value extends string = string>({
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder = "Select",
  disabled,
  required,
  invalid,
  name,
  size = "md",
  className,
  "aria-label": ariaLabel,
}: SelectProps<Value>) {
  return (
    <BaseSelect.Root
      items={options as SelectOption<Value>[]}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => {
        if (next !== null) onValueChange?.(next as Value);
      }}
      disabled={disabled}
      required={required}
      name={name}
    >
      <BaseSelect.Trigger
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        className={cn(
          controlSurface,
          size === "md" ? controlSize : "h-7 px-2 text-small",
          "flex items-center justify-between gap-2 text-left select-none",
          "data-popup-open:border-accent data-popup-open:ring-3 data-popup-open:ring-accent/20",
          className,
        )}
      >
        <BaseSelect.Value placeholder={placeholder} className="min-w-0 truncate data-placeholder:text-fg-3" />
        <BaseSelect.Icon className="shrink-0 text-fg-3">
          <ChevronsUpDown className="size-3.5" aria-hidden />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner sideOffset={6} alignItemWithTrigger={false} className="z-60 outline-none">
          <BaseSelect.Popup className={cn(popupSurface, "max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto overscroll-contain p-1")}>
            <BaseSelect.List>
              {options.map((option) => (
                <BaseSelect.Item
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  className={cn(popupItem, "pr-8", option.description && "items-start py-1.5")}
                >
                  {option.icon ? <span className="flex shrink-0 items-center text-fg-2 [&_svg]:size-4">{option.icon}</span> : null}
                  <span className="flex min-w-0 flex-col">
                    <BaseSelect.ItemText className="truncate">{option.label}</BaseSelect.ItemText>
                    {option.description ? (
                      <span className="text-caption text-fg-3">{option.description}</span>
                    ) : null}
                  </span>
                  <BaseSelect.ItemIndicator className="absolute right-2 text-accent-text">
                    <Check className="size-4" aria-hidden />
                  </BaseSelect.ItemIndicator>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
