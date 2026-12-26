"use client";

import * as React from "react";
import { Combobox as BaseCombobox } from "@base-ui/react/combobox";
import { Check, ChevronDown, X } from "lucide-react";
import { cn } from "./cn";
import { controlSurface, popupItem, popupSurface } from "./control";

export interface ComboboxOption<Value extends string = string> {
  value: Value;
  label: string;
  /** Muted text at the right of the row (a count, a distance). */
  hint?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface ComboboxProps<Value extends string = string> {
  options: readonly ComboboxOption<Value>[];
  value?: Value | null;
  defaultValue?: Value | null;
  onValueChange?: (value: Value | null) => void;
  /** A real example of what to type, for example "Search suburbs, e.g. Thamel". */
  placeholder?: string;
  /** Shown when the search matches nothing. */
  emptyText?: string;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  name?: string;
  /** Hides the clear button for a required choice. */
  clearable?: boolean;
  className?: string;
  "aria-label"?: string;
}

/** A searchable single-choice picker. Type to filter, arrows to move, Enter to pick. */
export function Combobox<Value extends string = string>({
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder = "Search",
  emptyText = "No matches. Try a shorter search.",
  disabled,
  required,
  invalid,
  name,
  clearable = true,
  className,
  "aria-label": ariaLabel,
}: ComboboxProps<Value>) {
  const findOption = (optionValue: Value | null | undefined) =>
    options.find((option) => option.value === optionValue) ?? null;

  return (
    <BaseCombobox.Root
      items={options as ComboboxOption<Value>[]}
      value={value === undefined ? undefined : findOption(value)}
      defaultValue={defaultValue === undefined ? undefined : findOption(defaultValue)}
      onValueChange={(next) => onValueChange?.(next ? next.value : null)}
      disabled={disabled}
      required={required}
      name={name}
    >
      <BaseCombobox.InputGroup
        className={cn(
          controlSurface,
          "relative flex h-9 items-center max-md:h-11",
          "has-[input:focus-visible]:border-accent has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-accent/20",
          "has-[input[aria-invalid=true]]:border-danger",
          className,
        )}
      >
        <BaseCombobox.Input
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-invalid={invalid || undefined}
          className={cn(
            "h-full min-w-0 flex-1 rounded-control bg-transparent pl-3 text-body text-fg outline-none max-md:text-title",
            "data-disabled:cursor-not-allowed data-disabled:text-fg-disabled",
          )}
        />
        <div className="flex shrink-0 items-center pr-1 text-fg-3">
          {clearable ? (
            <BaseCombobox.Clear
              aria-label="Clear selection"
              className="flex size-7 items-center justify-center rounded-inner outline-none transition-colors duration-quick hover:bg-hover hover:text-fg focus-visible:bg-hover focus-visible:text-fg"
            >
              <X className="size-3.5" aria-hidden />
            </BaseCombobox.Clear>
          ) : null}
          <BaseCombobox.Trigger
            aria-label="Show options"
            className="flex size-7 items-center justify-center rounded-inner outline-none transition-colors duration-quick hover:bg-hover hover:text-fg focus-visible:bg-hover data-disabled:pointer-events-none"
          >
            <ChevronDown className="size-4" aria-hidden />
          </BaseCombobox.Trigger>
        </div>
      </BaseCombobox.InputGroup>
      <BaseCombobox.Portal>
        <BaseCombobox.Positioner sideOffset={6} className="z-60 outline-none">
          <BaseCombobox.Popup
            className={cn(
              popupSurface,
              "max-h-[min(var(--available-height),18rem)] w-(--anchor-width) min-w-48 overflow-y-auto overscroll-contain p-1",
            )}
          >
            <BaseCombobox.Empty className="px-2 py-3 text-small text-fg-3 empty:hidden">
              {emptyText}
            </BaseCombobox.Empty>
            <BaseCombobox.List>
              {(option: ComboboxOption<Value>) => (
                <BaseCombobox.Item
                  key={option.value}
                  value={option}
                  disabled={option.disabled}
                  className={cn(popupItem, "pr-8")}
                >
                  {option.icon ? <span className="flex shrink-0 items-center text-fg-2 [&_svg]:size-4">{option.icon}</span> : null}
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  {option.hint ? <span className="shrink-0 text-caption text-fg-3 tabular">{option.hint}</span> : null}
                  <BaseCombobox.ItemIndicator className="absolute right-2 text-accent-text">
                    <Check className="size-4" aria-hidden />
                  </BaseCombobox.ItemIndicator>
                </BaseCombobox.Item>
              )}
            </BaseCombobox.List>
          </BaseCombobox.Popup>
        </BaseCombobox.Positioner>
      </BaseCombobox.Portal>
    </BaseCombobox.Root>
  );
}
