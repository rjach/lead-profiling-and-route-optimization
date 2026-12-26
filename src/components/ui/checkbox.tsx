"use client";

import * as React from "react";
import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { cn } from "./cn";

export interface CheckboxProps extends Omit<React.ComponentProps<typeof BaseCheckbox.Root>, "className" | "children"> {
  /** Text beside the box. The whole row is clickable. Omit only when `aria-label` is set. */
  label?: React.ReactNode;
  /** Second line under the label. */
  description?: React.ReactNode;
  invalid?: boolean;
  className?: string;
}

/** Checkbox for choices that are saved with a form. For settings that apply at once use `Switch`. */
export function Checkbox({ label, description, invalid, className, ...props }: CheckboxProps) {
  const box = (
    <BaseCheckbox.Root
      aria-invalid={invalid || undefined}
      className={cn(
        "group/checkbox touch-target focus-ring mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-[5px] border border-line-strong bg-surface shadow-control",
        "transition-[background-color,border-color,box-shadow] duration-quick",
        "hover:not-data-disabled:border-line-hover",
        "data-checked:border-transparent data-checked:bg-accent data-checked:shadow-edge",
        "data-indeterminate:border-transparent data-indeterminate:bg-accent data-indeterminate:shadow-edge",
        "aria-invalid:border-danger",
        "data-disabled:cursor-not-allowed data-disabled:opacity-50",
        !label && className,
      )}
      {...props}
    >
      <BaseCheckbox.Indicator keepMounted className="flex text-accent-fg">
        <svg viewBox="0 0 12 12" className="size-3" fill="none" aria-hidden>
          <path
            d="M2.5 6.4 5 8.8l4.5-5.4"
            pathLength={1}
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="[stroke-dasharray:1] [stroke-dashoffset:1] transition-[stroke-dashoffset] duration-quick ease-out group-data-checked/checkbox:[stroke-dashoffset:0] group-data-indeterminate/checkbox:hidden"
          />
          <path
            d="M3 6h6"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            className="hidden group-data-indeterminate/checkbox:block"
          />
        </svg>
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  );
  if (!label) return box;
  return (
    <label className={cn("flex w-fit items-start gap-2 text-body text-fg has-data-disabled:text-fg-disabled max-md:min-h-11 max-md:items-center", className)}>
      {box}
      <span className="flex flex-col">
        {label}
        {description ? <span className="text-small text-fg-3">{description}</span> : null}
      </span>
    </label>
  );
}
