"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import type { Day } from "@/server/types";
import { dayAndMonth } from "./format";

export interface WeekPagerProps {
  weeks: readonly (readonly Day[])[];
  index: number;
  onIndexChange: (index: number) => void;
}

/** Moves through the weeks of a longer plan. A one-week plan has nothing to page. */
export function WeekPager({ weeks, index, onIndexChange }: WeekPagerProps) {
  if (weeks.length < 2) return null;
  const week = weeks[index];
  return (
    <div className="flex items-center gap-1">
      <IconButton label="Previous week" size="sm" disabled={index === 0} onClick={() => onIndexChange(index - 1)}>
        <ChevronLeft aria-hidden />
      </IconButton>
      <p aria-live="polite" className="min-w-36 text-center text-small text-fg-2 tabular">
        <span className="font-medium text-fg">
          {dayAndMonth(week[0])}
          {week.length > 1 ? ` to ${dayAndMonth(week[week.length - 1])}` : null}
        </span>
        <span className="sr-only">
          , week {index + 1} of {weeks.length}
        </span>
      </p>
      <IconButton label="Next week" size="sm" disabled={index === weeks.length - 1} onClick={() => onIndexChange(index + 1)}>
        <ChevronRight aria-hidden />
      </IconButton>
    </div>
  );
}
