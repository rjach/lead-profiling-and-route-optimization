"use client";

import * as React from "react";
import { Field as BaseField } from "@base-ui/react/field";
import { cn } from "./cn";
import { controlSurface } from "./control";

export interface TextareaProps extends Omit<React.ComponentProps<"textarea">, "className"> {
  className?: string;
  /** Marks the field invalid when it is used outside a `Field`. */
  invalid?: boolean;
}

/** Multi-line text input. Wired to the surrounding `Field` label, helper and error. */
export function Textarea({ className, invalid, rows = 3, ...props }: TextareaProps) {
  return (
    <BaseField.Control
      render={<textarea rows={rows} {...props} />}
      aria-invalid={invalid || undefined}
      className={cn(
        controlSurface,
        "block min-h-20 resize-y px-3 py-2 text-body max-md:text-title",
        className,
      )}
    />
  );
}
