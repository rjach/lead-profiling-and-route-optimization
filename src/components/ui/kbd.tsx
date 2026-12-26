import * as React from "react";
import { cn } from "./cn";

export interface KbdProps extends React.ComponentProps<"kbd"> {
  /** `inverse` is for dark surfaces such as tooltips. */
  tone?: "default" | "inverse";
}

/** One keyboard key. Render one `Kbd` per key: `<Kbd>⌘</Kbd><Kbd>K</Kbd>`. */
export function Kbd({ tone = "default", className, ...props }: KbdProps) {
  return (
    <kbd
      className={cn(
        "inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[4px] px-1 text-[11px] leading-none font-medium tabular",
        tone === "default"
          ? "border border-line bg-fill text-fg-2"
          : "bg-white/15 text-tooltip-fg dark:bg-black/10",
        className,
      )}
      {...props}
    />
  );
}
