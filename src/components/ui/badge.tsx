import * as React from "react";
import { cn } from "./cn";

export type BadgeVariant = "neutral" | "info" | "success" | "warning" | "danger" | "band";
export type LeadBand = "HIGH" | "MEDIUM" | "LOW";

const VARIANT_CLASS: Record<Exclude<BadgeVariant, "band">, string> = {
  neutral: "bg-fill text-fg-2",
  info: "bg-info-subtle text-info-text",
  success: "bg-success-subtle text-success-text",
  warning: "bg-warning-subtle text-warning-text",
  danger: "bg-danger-subtle text-danger-text",
};

/** Bands are a ranking, not a status: strongest takes the accent, weakest stays neutral. */
const BAND: Record<LeadBand, { label: string; bars: number; className: string }> = {
  HIGH: { label: "High", bars: 3, className: "bg-accent-subtle text-accent-text" },
  MEDIUM: { label: "Medium", bars: 2, className: "bg-warning-subtle text-warning-text" },
  LOW: { label: "Low", bars: 1, className: "bg-fill text-fg-2" },
};
const DEFAULT_BAND: LeadBand = "LOW";
const BAND_BAR_COUNT = 3;

export interface BadgeProps extends Omit<React.ComponentProps<"span">, "children"> {
  variant?: BadgeVariant;
  /** Required with `variant="band"`. The label is written for you. */
  band?: LeadBand;
  /** A 6px status dot before the text. Only for real, changing status. */
  dot?: boolean;
  children?: React.ReactNode;
}

function BandBars({ filled }: { filled: number }) {
  return (
    <svg viewBox="0 0 10 10" className="size-2.5 shrink-0" aria-hidden>
      {Array.from({ length: BAND_BAR_COUNT }, (_, index) => (
        <rect
          key={index}
          x={index * 3.5}
          y={6 - index * 3}
          width="2.5"
          height={4 + index * 3}
          rx="0.75"
          fill="currentColor"
          opacity={index < filled ? 1 : 0.25}
        />
      ))}
    </svg>
  );
}

/** A 20px label for state or category. If removing it loses nothing, remove it. */
export function Badge({ variant = "neutral", band, dot = false, className, children, ...props }: BadgeProps) {
  const bandInfo = variant === "band" ? (BAND[band ?? DEFAULT_BAND] ?? BAND[DEFAULT_BAND]) : null;
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1.5 rounded-inner px-1.5 text-caption font-medium whitespace-nowrap",
        bandInfo ? bandInfo.className : VARIANT_CLASS[variant as Exclude<BadgeVariant, "band">],
        className,
      )}
      {...props}
    >
      {bandInfo ? <BandBars filled={bandInfo.bars} /> : null}
      {dot && !bandInfo ? <span className="size-1.5 rounded-full bg-current" aria-hidden /> : null}
      {bandInfo ? (children ?? bandInfo.label) : children}
    </span>
  );
}
