import * as React from "react";
import { cn } from "./cn";
import { repColorVar } from "./rep-colors";

const SIZE_CLASS = {
  xs: "size-5 text-[10px]",
  sm: "size-6 text-[11px]",
  md: "size-8 text-caption",
  lg: "size-10 text-body",
} as const;

const MAX_INITIALS = 2;

/**
 * First letters of the first and last word of a name.
 *
 * @param name - A person's full name, possibly empty
 * @returns Up to two upper-case letters, or "?" when the name has none
 */
export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const picked = words.length === 1 ? [words[0]] : [words[0], words[words.length - 1]];
  return picked
    .map((word) => Array.from(word)[0]?.toUpperCase() ?? "")
    .join("")
    .slice(0, MAX_INITIALS);
}

export interface AvatarProps extends Omit<React.ComponentProps<"span">, "children"> {
  /** Full name. Used for the initials and the accessible name. */
  name: string;
  /** Rep colour id from `REP_COLORS`. Unknown ids fall back to the first colour. */
  colorId?: string | null;
  size?: keyof typeof SIZE_CLASS;
}

/** Initials on the rep's colour. The same colour marks the rep on the map and calendar. */
export function Avatar({ name, colorId, size = "md", className, style, ...props }: AvatarProps) {
  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-medium text-rep-fg select-none",
        "shadow-[inset_0_0_0_1px_oklch(0_0_0/0.1)] dark:shadow-[inset_0_0_0_1px_oklch(1_0_0/0.1)]",
        SIZE_CLASS[size],
        className,
      )}
      style={{ backgroundColor: repColorVar(colorId), ...style }}
      {...props}
    >
      <span aria-hidden>{getInitials(name)}</span>
    </span>
  );
}
