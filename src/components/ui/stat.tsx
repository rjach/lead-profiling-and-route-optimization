"use client";

import * as React from "react";
import NumberFlow, { type Format } from "@number-flow/react";
import { cn } from "./cn";

export interface StatProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** Short name of the number, shown above it. */
  label: React.ReactNode;
  /** The number. It animates when it changes. Pass null while it is unknown. */
  value: number | null;
  /** `Intl.NumberFormat` options, for example `{ maximumFractionDigits: 1 }`. */
  format?: Format;
  /** Unit after the number, for example "km". */
  unit?: string;
  /** One line under the number: the comparison period or what the number counts. */
  hint?: React.ReactNode;
  size?: "md" | "lg";
}

const UNKNOWN_VALUE = "Not yet";

/**
 * A label over a tabular number. No box around it: line a few up with spacing,
 * and let the most important one be `lg`.
 */
export function Stat({ label, value, format, unit, hint, size = "md", className, ...props }: StatProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5", className)} {...props}>
      <div className="text-small text-fg-2">{label}</div>
      <div
        className={cn(
          "flex items-baseline gap-1 font-mono font-medium text-fg tabular",
          size === "lg" ? "text-display" : "text-heading",
        )}
      >
        {value === null ? (
          <span className="font-sans text-fg-3">{UNKNOWN_VALUE}</span>
        ) : (
          <NumberFlow value={value} format={format} />
        )}
        {unit && value !== null ? <span className="font-sans text-small font-normal text-fg-3">{unit}</span> : null}
      </div>
      {hint ? <div className="text-caption text-fg-3">{hint}</div> : null}
    </div>
  );
}
