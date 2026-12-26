"use client";

import * as React from "react";
import { Switch as BaseSwitch } from "@base-ui/react/switch";
import { cn } from "./cn";

export interface SwitchProps extends Omit<React.ComponentProps<typeof BaseSwitch.Root>, "className" | "children"> {
  /** Text beside the switch. The whole row is clickable. Omit only when `aria-label` is set. */
  label?: React.ReactNode;
  description?: React.ReactNode;
  /** Puts the switch at the right end of the row, for settings lists. */
  align?: "start" | "end";
  className?: string;
}

/** A switch for settings that apply immediately. */
export function Switch({ label, description, align = "start", className, ...props }: SwitchProps) {
  const control = (
    <BaseSwitch.Root
      className={cn(
        "group/switch touch-target focus-ring relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full bg-fill-2 p-0.5",
        "shadow-[inset_0_0_0_1px_var(--line)] transition-[background-color,box-shadow] duration-quick",
        "hover:not-data-disabled:bg-press data-checked:bg-accent data-checked:shadow-none data-checked:hover:not-data-disabled:bg-accent-hover",
        "data-disabled:cursor-not-allowed data-disabled:opacity-50",
        !label && className,
      )}
      {...props}
    >
      <BaseSwitch.Thumb
        className={cn(
          "motion-move block size-3.5 rounded-full bg-white shadow-thumb transition-[translate,width] duration-quick ease-out",
          "data-checked:translate-x-3.5 group-active/switch:not-group-data-disabled/switch:w-4 group-active/switch:data-checked:translate-x-3",
        )}
      />
    </BaseSwitch.Root>
  );
  if (!label) return control;
  return (
    <label
      className={cn(
        "flex items-start gap-3 text-body text-fg has-data-disabled:text-fg-disabled max-md:min-h-11 max-md:items-center",
        align === "end" ? "w-full justify-between" : "w-fit",
        className,
      )}
    >
      <span className={cn("flex flex-col", align === "end" ? "order-first" : "order-last")}>
        {label}
        {description ? <span className="text-small text-fg-3">{description}</span> : null}
      </span>
      <span className="flex h-5 items-center">{control}</span>
    </label>
  );
}
