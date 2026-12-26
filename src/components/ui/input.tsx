"use client";

import * as React from "react";
import { Input as BaseInput } from "@base-ui/react/input";
import { cn } from "./cn";
import { controlSize, controlSurface } from "./control";

export interface InputProps extends Omit<React.ComponentProps<typeof BaseInput>, "className" | "size"> {
  className?: string;
  /** Marks the field invalid when it is used outside a `Field`. Inside a `Field`, set `error` there. */
  invalid?: boolean;
  /** Icon or short text inside the left edge. */
  leading?: React.ReactNode;
  /** Icon, unit or button inside the right edge. */
  trailing?: React.ReactNode;
}

/** Single-line text input. Give it a real example as the placeholder and a label through `Field`. */
export function Input({ className, invalid, leading, trailing, ...props }: InputProps) {
  const input = (
    <BaseInput
      aria-invalid={invalid || undefined}
      className={cn(
        controlSurface,
        controlSize,
        leading ? "pl-9" : null,
        trailing ? "pr-9" : null,
        className,
      )}
      {...props}
    />
  );
  if (!leading && !trailing) return input;
  return (
    <div className="relative w-full">
      {leading ? (
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-fg-3 [&_svg]:size-4">
          {leading}
        </span>
      ) : null}
      {input}
      {trailing ? (
        <span className="absolute inset-y-0 right-2.5 flex items-center text-small text-fg-3 [&_svg]:size-4">
          {trailing}
        </span>
      ) : null}
    </div>
  );
}
