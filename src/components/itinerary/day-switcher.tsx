"use client";

import * as React from "react";
import { cn } from "@/components/ui/cn";
import type { Day } from "@/server/types";
import type { ItineraryDay } from "./itinerary-data";
import { formatDayNumber, formatLongDay, formatWeekday } from "./itinerary-format";

interface DaySwitcherProps {
  days: ItineraryDay[];
  value: Day;
  today: Day;
  /** Id of the panel that shows the picked day. */
  panelId: string;
  onValueChange: (date: Day) => void;
}

/** @returns The index an arrow, Home or End key moves to, or null for any other key */
function indexAfterKey(key: string, index: number, count: number): number | null {
  if (key === "ArrowRight") return Math.min(index + 1, count - 1);
  if (key === "ArrowLeft") return Math.max(index - 1, 0);
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

function describeDay(day: ItineraryDay, isToday: boolean): string {
  const count = day.stops.length;
  const visits = count === 0 ? "no visits" : `${count} ${count === 1 ? "visit" : "visits"}`;
  return `${formatLongDay(day.date)}${isToday ? ", today" : ""}, ${visits}`;
}

/** The plan's working days in one row. It scrolls sideways when a month does not fit. */
export function DaySwitcher({ days, value, today, panelId, onValueChange }: DaySwitcherProps) {
  const listRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const list = listRef.current;
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!list || !tab) return;
    // Scrolls only this row. `scrollIntoView` would also move the page under it.
    list.scrollTo({ left: tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2 });
  }, [value]);

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    const next = indexAfterKey(event.key, index, days.length);
    if (next === null) return;
    event.preventDefault();
    onValueChange(days[next].date);
    listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label="Day"
      className="relative flex gap-1 overflow-x-auto overscroll-x-contain px-4 py-1.5 [scrollbar-width:none] md:px-6"
    >
      {days.map((day, index) => {
        const isSelected = day.date === value;
        const isToday = day.date === today;
        return (
          <button
            key={day.date}
            type="button"
            role="tab"
            aria-selected={isSelected}
            aria-controls={panelId}
            aria-label={describeDay(day, isToday)}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onValueChange(day.date)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "focus-ring relative flex h-14 min-w-13 max-w-18 flex-1 lg:min-w-12 flex-col items-center justify-center rounded-control",
              "transition-colors duration-quick",
              isSelected ? "bg-fg text-bg" : "text-fg-2 hover:bg-hover hover:text-fg active:bg-press",
              !isSelected && day.stops.length === 0 && "text-fg-3",
            )}
          >
            <span className={cn("text-caption", isSelected ? "opacity-75" : "text-fg-3")}>
              {formatWeekday(day.date)}
            </span>
            <span className="tabular text-title font-semibold">{formatDayNumber(day.date)}</span>
            {isToday ? (
              <span
                aria-hidden
                className={cn("absolute bottom-1 size-1 rounded-full", isSelected ? "bg-bg" : "bg-accent")}
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
