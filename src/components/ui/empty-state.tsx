import * as React from "react";
import { cn } from "./cn";

export interface EmptyStateProps extends Omit<React.ComponentProps<"div">, "title"> {
  /** What will appear here. Short, sentence case. */
  title: React.ReactNode;
  /** How it fills up, or how to fix a search with no results. */
  description?: React.ReactNode;
  /** One primary action. */
  action?: React.ReactNode;
  /** A quieter second action or link. */
  secondaryAction?: React.ReactNode;
  /** Optional small drawing or ghosted preview above the text. */
  visual?: React.ReactNode;
  /** `start` sits on the page's left edge, `center` is for a small panel or table body. */
  align?: "start" | "center";
}

/** Says what belongs in an empty area and gives one way to fill it. Never just "No data". */
export function EmptyState({
  title,
  description,
  action,
  secondaryAction,
  visual,
  align = "start",
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex max-w-md flex-col gap-4",
        align === "center" ? "mx-auto items-center text-center" : "items-start",
        className,
      )}
      {...props}
    >
      {visual ? <div className="text-fg-3">{visual}</div> : null}
      <div className="flex flex-col gap-1">
        <h2 className="text-title font-semibold text-fg">{title}</h2>
        {description ? <p className="text-body text-fg-2">{description}</p> : null}
      </div>
      {action || secondaryAction ? (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}
