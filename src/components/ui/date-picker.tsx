"use client";

import * as React from "react";
import {
  addDays,
  addMonths,
  addYears,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isAfter,
  isBefore,
  isSameDay,
  isSameMonth,
  isWeekend,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "./cn";
import { controlSize, controlSurface } from "./control";
import { useFieldContext } from "./field";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

/** Weeks start on Monday everywhere in Rounds. */
const WEEK_OPTIONS = { weekStartsOn: 1 } as const;
const DAYS_IN_WEEK = 7;
const DISPLAY_FORMAT = "EEE d MMM yyyy";
const MONTH_FORMAT = "MMMM yyyy";
const DAY_LABEL_FORMAT = "EEEE d MMMM yyyy";

export interface CalendarProps {
  value?: Date | null;
  onValueChange?: (date: Date) => void;
  /** Saturdays and Sundays cannot be picked. */
  disableWeekends?: boolean;
  /** Earliest and latest day that can be picked, inclusive. */
  min?: Date;
  max?: Date;
  /** Extra rule for days that cannot be picked. */
  isDateDisabled?: (date: Date) => boolean;
  /** The day marked as today. Pass it when rendering on the server, where the clock is not read. */
  today?: Date;
  /** Moves focus to the selected day on mount, for use inside a popover. */
  autoFocus?: boolean;
  className?: string;
}

function chunkWeeks(days: Date[]): Date[][] {
  const weeks: Date[][] = [];
  for (let index = 0; index < days.length; index += DAYS_IN_WEEK) {
    weeks.push(days.slice(index, index + DAYS_IN_WEEK));
  }
  return weeks;
}

/** Maps a key press to the day that should take focus, or null when the key is not ours. */
function getNextFocusDate(key: string, shiftKey: boolean, from: Date): Date | null {
  switch (key) {
    case "ArrowLeft":
      return addDays(from, -1);
    case "ArrowRight":
      return addDays(from, 1);
    case "ArrowUp":
      return addDays(from, -DAYS_IN_WEEK);
    case "ArrowDown":
      return addDays(from, DAYS_IN_WEEK);
    case "Home":
      return startOfWeek(from, WEEK_OPTIONS);
    case "End":
      return startOfDay(endOfWeek(from, WEEK_OPTIONS));
    case "PageUp":
      return shiftKey ? addYears(from, -1) : addMonths(from, -1);
    case "PageDown":
      return shiftKey ? addYears(from, 1) : addMonths(from, 1);
    default:
      return null;
  }
}

/**
 * A month grid, Monday first. Arrow keys move by day and week, Home and End jump to the ends of
 * the week, PageUp and PageDown change month (with Shift, year), Enter or Space picks.
 */
export function Calendar({
  value,
  onValueChange,
  disableWeekends = false,
  min,
  max,
  isDateDisabled,
  today: todayProp,
  autoFocus = false,
  className,
}: CalendarProps) {
  const [today] = React.useState(() => startOfDay(todayProp ?? new Date()));
  const [focusedDate, setFocusedDate] = React.useState(() => startOfDay(value ?? today));
  const [viewMonth, setViewMonth] = React.useState(() => startOfMonth(value ?? today));
  const gridRef = React.useRef<HTMLDivElement>(null);
  const focusAfterRender = React.useRef(autoFocus);

  React.useEffect(() => {
    if (!focusAfterRender.current) return;
    focusAfterRender.current = false;
    gridRef.current?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus();
  }, [focusedDate]);

  const isDisabled = (date: Date) =>
    (disableWeekends && isWeekend(date)) ||
    (min !== undefined && isBefore(date, startOfDay(min))) ||
    (max !== undefined && isAfter(date, startOfDay(max))) ||
    Boolean(isDateDisabled?.(date));

  const moveFocus = (date: Date) => {
    focusAfterRender.current = true;
    setFocusedDate(date);
    if (!isSameMonth(date, viewMonth)) setViewMonth(startOfMonth(date));
  };

  const showMonth = (month: Date) => {
    setViewMonth(month);
    // Keep the roving tab stop inside the month on screen.
    setFocusedDate(value && isSameMonth(value, month) ? startOfDay(value) : month);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    const next = getNextFocusDate(event.key, event.shiftKey, focusedDate);
    if (!next) return;
    event.preventDefault();
    moveFocus(next);
  };

  const days = eachDayOfInterval({
    start: startOfWeek(viewMonth, WEEK_OPTIONS),
    end: endOfWeek(endOfMonth(viewMonth), WEEK_OPTIONS),
  });
  const weeks = chunkWeeks(days);
  const navButton =
    "touch-target focus-ring flex size-7 items-center justify-center rounded-control text-fg-2 transition-colors duration-quick hover:bg-hover hover:text-fg active:bg-press";

  return (
    <div className={cn("w-fit select-none", className)}>
      <div className="flex items-center justify-between pb-2 pl-2">
        <div aria-live="polite" className="text-body font-semibold text-fg">
          {format(viewMonth, MONTH_FORMAT)}
        </div>
        <div className="flex items-center gap-0.5">
          <button type="button" aria-label="Previous month" className={navButton} onClick={() => showMonth(addMonths(viewMonth, -1))}>
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button type="button" aria-label="Next month" className={navButton} onClick={() => showMonth(addMonths(viewMonth, 1))}>
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>
      <div ref={gridRef} role="grid" aria-label={format(viewMonth, MONTH_FORMAT)} onKeyDown={handleKeyDown}>
        <div role="row" className="grid grid-cols-7">
          {weeks[0].map((day) => (
            <div
              key={day.toISOString()}
              role="columnheader"
              aria-label={format(day, "EEEE")}
              className={cn(
                "flex h-8 w-9 items-center justify-center text-caption font-medium text-fg-3 max-md:w-10",
                disableWeekends && isWeekend(day) && "text-fg-disabled",
              )}
            >
              {format(day, "EEEEEE")}
            </div>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week[0].toISOString()} role="row" className="grid grid-cols-7">
            {week.map((day) => {
              const selected = value ? isSameDay(day, value) : false;
              const disabled = isDisabled(day);
              const outside = !isSameMonth(day, viewMonth);
              const isToday = isSameDay(day, today);
              return (
                <div key={day.toISOString()} role="gridcell" aria-selected={selected} className="flex items-center justify-center p-px">
                  <button
                    type="button"
                    tabIndex={isSameDay(day, focusedDate) ? 0 : -1}
                    aria-label={format(day, DAY_LABEL_FORMAT)}
                    aria-disabled={disabled || undefined}
                    aria-current={isToday ? "date" : undefined}
                    onClick={() => {
                      if (disabled) return;
                      setFocusedDate(day);
                      onValueChange?.(day);
                    }}
                    onFocus={() => setFocusedDate(day)}
                    className={cn(
                      "relative flex size-[34px] items-center justify-center rounded-control font-mono text-small tabular outline-none max-md:size-[38px]",
                      "transition-colors duration-micro focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                      outside ? "text-fg-disabled" : "text-fg",
                      !disabled && !selected && "hover:bg-hover active:bg-press",
                      disabled && "cursor-not-allowed text-fg-disabled line-through decoration-line-strong",
                      selected && "bg-accent font-medium text-accent-fg shadow-edge",
                    )}
                  >
                    {format(day, "d")}
                    {isToday && !selected ? (
                      <span aria-hidden className="absolute bottom-1 size-1 rounded-full bg-accent" />
                    ) : null}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export interface DatePickerProps extends Omit<CalendarProps, "className" | "autoFocus" | "value" | "onValueChange"> {
  value: Date | null;
  onValueChange: (date: Date) => void;
  /** A real example, for example "Pick a day, e.g. Mon 14 Jul". */
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  "aria-label"?: string;
  /** Open state, when the screen needs to control it. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/** A date field that opens the project calendar in a popover. Never the browser's date picker. */
export function DatePicker({
  value,
  onValueChange,
  placeholder = "Pick a day",
  disabled,
  invalid,
  className,
  "aria-label": ariaLabel,
  open: openProp,
  onOpenChange,
  ...calendarProps
}: DatePickerProps) {
  const triggerId = React.useId();
  const calendarRef = React.useRef<HTMLDivElement>(null);
  const field = useFieldContext();
  const isInvalid = invalid ?? field?.invalid ?? false;
  const [openState, setOpenState] = React.useState(false);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        disabled={disabled}
        id={triggerId}
        aria-label={ariaLabel}
        // The trigger is a button, so the field label is joined with the chosen date to name it.
        aria-labelledby={field && !ariaLabel ? `${field.labelId} ${triggerId}` : undefined}
        aria-describedby={field?.messageId}
        aria-invalid={isInvalid || undefined}
        className={cn(
          controlSurface,
          controlSize,
          "flex items-center gap-2 text-left select-none",
          "data-popup-open:border-accent data-popup-open:ring-3 data-popup-open:ring-accent/20",
          className,
        )}
      >
        <CalendarDays className="size-4 shrink-0 text-fg-3" aria-hidden />
        {value ? (
          <span className="min-w-0 truncate">{format(value, DISPLAY_FORMAT)}</span>
        ) : (
          <span className="min-w-0 truncate text-fg-3">{placeholder}</span>
        )}
      </PopoverTrigger>
      <PopoverContent
        className="w-auto p-3"
        aria-label="Choose a date"
        // Focus lands on the selected day (or today), not on the month buttons, so arrow keys work at once.
        initialFocus={() => calendarRef.current?.querySelector<HTMLElement>('[role="grid"] button[tabindex="0"]') ?? true}
      >
        <div ref={calendarRef}>
          <Calendar
            {...calendarProps}
            value={value}
            onValueChange={(date) => {
              onValueChange(date);
              setOpen(false);
            }}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}
