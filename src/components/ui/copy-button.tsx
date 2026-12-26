"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "./cn";

const COPIED_FEEDBACK_MS = 1600;

/**
 * Copies text and reports "copied" for a moment.
 *
 * @param value - Text to put on the clipboard
 * @returns `copied` flag and the `copy` action
 */
export function useCopy(value: string) {
  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const copy = React.useCallback(async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard access can be denied (insecure origin, permissions). Leave the label unchanged.
      return;
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
  }, [value]);

  return { copied, copy };
}

/** Both icons share one grid cell so the swap never shifts layout. */
function CopyIcon({ copied }: { copied: boolean }) {
  const layer = "col-start-1 row-start-1 size-3.5 transition-[opacity,scale,filter] duration-quick ease-in-out";
  return (
    <span className="grid" aria-hidden>
      <Copy className={cn(layer, copied && "scale-75 opacity-0 blur-[2px]")} />
      <Check className={cn(layer, "stroke-2!", !copied && "scale-75 opacity-0 blur-[2px]")} />
    </span>
  );
}

export interface CopyButtonProps extends Omit<React.ComponentProps<"button">, "children" | "value"> {
  /** Text put on the clipboard. */
  value: string;
  /** Word shown at rest. */
  label?: string;
  /** Word shown after copying. */
  copiedLabel?: string;
}

/** Copy key that reads as copied from across the row: icon swap, the word changes, and a brief tint. */
export function CopyButton({ value, label = "Copy", copiedLabel = "Copied", className, ...props }: CopyButtonProps) {
  const { copied, copy } = useCopy(value);
  return (
    <button
      type="button"
      onClick={copy}
      data-copied={copied ? "" : undefined}
      className={cn(
        "touch-target focus-ring inline-flex h-7 shrink-0 items-center gap-1.5 rounded-control px-2 text-small font-medium text-fg-2",
        "transition-[background-color,color,transform] duration-quick ease-out",
        "hover:bg-hover hover:text-fg active:scale-[0.97] active:bg-press",
        "data-copied:bg-success-subtle data-copied:text-success-text",
        className,
      )}
      {...props}
    >
      <CopyIcon copied={copied} />
      {/* Both words are laid out so the width holds; only one is visible. */}
      <span className="grid text-left">
        <span className={cn("col-start-1 row-start-1 transition-opacity duration-quick", copied && "opacity-0")}>{label}</span>
        <span aria-hidden={!copied} className={cn("col-start-1 row-start-1 transition-opacity duration-quick", !copied && "opacity-0")}>
          {copiedLabel}
        </span>
      </span>
      <span role="status" className="sr-only">
        {copied ? copiedLabel : ""}
      </span>
    </button>
  );
}

export interface CopyFieldProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** The ID, address or link to show and copy. */
  value: string;
  /** Names the value for screen readers, for example "Plan ID". */
  label: string;
}

/** A value in mono with its copy key. The whole row tints when copied. */
export function CopyField({ value, label, className, ...props }: CopyFieldProps) {
  const { copied, copy } = useCopy(value);
  return (
    <div
      data-copied={copied ? "" : undefined}
      className={cn(
        "flex h-9 min-w-0 items-center gap-2 rounded-control bg-fill pr-1 pl-3 transition-colors duration-fast",
        "data-copied:bg-success-subtle",
        className,
      )}
      {...props}
    >
      <span className="sr-only">{label}</span>
      <span className="min-w-0 flex-1 truncate font-mono text-small text-fg">{value}</span>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${label}`}
        className={cn(
          "touch-target focus-ring inline-flex h-7 shrink-0 items-center gap-1.5 rounded-inner px-2 text-small font-medium text-fg-2",
          "transition-[background-color,color,transform] duration-quick ease-out hover:bg-hover hover:text-fg active:scale-[0.97]",
          copied && "text-success-text hover:text-success-text",
        )}
      >
        <CopyIcon copied={copied} />
        <span className="grid text-left">
          <span className={cn("col-start-1 row-start-1 transition-opacity duration-quick", copied && "opacity-0")}>Copy</span>
          <span aria-hidden={!copied} className={cn("col-start-1 row-start-1 transition-opacity duration-quick", !copied && "opacity-0")}>
            Copied
          </span>
        </span>
      </button>
      <span role="status" className="sr-only">
        {copied ? `${label} copied` : ""}
      </span>
    </div>
  );
}
