import * as React from "react";

interface TimelineRowProps extends React.ComponentProps<"li"> {
  /** Sits on the line at the left. */
  marker: React.ReactNode;
  /** The last row ends the line. */
  isLast?: boolean;
}

/** A row on the day's line: a marker at the left, joined to the next one, and the content beside it. */
export function TimelineRow({ marker, isLast = false, children, ...props }: TimelineRowProps) {
  return (
    <li className="relative flex scroll-mt-20 gap-3" {...props}>
      <div className="flex w-7 shrink-0 flex-col items-center">
        {marker}
        {isLast ? null : <span aria-hidden className="my-1 w-0.5 flex-1 rounded-full bg-fill-2" />}
      </div>
      <div className={isLast ? "min-w-0 flex-1" : "min-w-0 flex-1 pb-7"}>{children}</div>
    </li>
  );
}
