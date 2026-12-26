"use client";

import * as React from "react";
import { MotionConfig, motion } from "motion/react";
import { Check } from "lucide-react";
import { cn } from "@/components/ui/cn";
import type { Day, PlanRep, PlanView, RepTotals, RouteDayView } from "@/server/types";
import { DayTimeline } from "./day-timeline";
import { dayAndMonth, formatCount, formatKm, fullDay, plural, weekdayShort } from "./format";
import { RepAvatar } from "./rep-identity";
import type { PlanSelection } from "./use-plan-selection";

/** Finds a rep's day. Every rep has one for every working day, empty or not. */
export type RouteDayLookup = (repId: string, date: Day) => RouteDayView | undefined;

type CellPosition = { repId: string; date: Day };

export interface PlanCalendarProps {
  plan: PlanView;
  /** The working days on show: one calendar week. */
  week: readonly Day[];
  today: Day;
  findDay: RouteDayLookup;
  selection: PlanSelection;
  onSelectCell: (cell: CellPosition) => void;
  onSelectRep: (repId: string | null) => void;
  /** Asked for when the arrow keys leave the week on show. */
  onShowDate: (date: Day) => void;
}

const RING_TRANSITION = { type: "spring", duration: 0.28, bounce: 0 } as const;
/** Slices "31" out of "2026-12-31". */
const DAY_OF_MONTH = -2;
const cellKey = ({ repId, date }: CellPosition) => `${repId}:${date}`;

function step<T>(items: readonly T[], from: T, by: number): T {
  const index = items.indexOf(from) + by;
  return items[Math.min(items.length - 1, Math.max(0, index))];
}

/** Maps a key press to the cell that should take focus, or null when the key is not ours. */
function cellAfterKey(key: string, from: CellPosition, repIds: readonly string[], days: readonly Day[], week: readonly Day[]): CellPosition | null {
  switch (key) {
    case "ArrowLeft":
      return { ...from, date: step(days, from.date, -1) };
    case "ArrowRight":
      return { ...from, date: step(days, from.date, 1) };
    case "ArrowUp":
      return { ...from, repId: step(repIds, from.repId, -1) };
    case "ArrowDown":
      return { ...from, repId: step(repIds, from.repId, 1) };
    case "Home":
      return { ...from, date: week[0] };
    case "End":
      return { ...from, date: week[week.length - 1] };
    default:
      return null;
  }
}

/** Reps down the side, one week of working days across. Arrow keys move, Enter opens a day. */
export function PlanCalendar({ plan, week, today, findDay, selection, onSelectCell, onSelectRep, onShowDate }: PlanCalendarProps) {
  const grid = React.useRef<HTMLDivElement>(null);
  const [focused, setFocused] = React.useState<CellPosition | null>(null);
  const focusAfterRender = React.useRef<string | null>(null);

  const repIds = plan.reps.map((rep) => rep.id);
  // One cell is in the tab order: the last one focused, else the selected one, else the first.
  const wanted = focused ?? { repId: selection.repId ?? repIds[0], date: selection.date ?? week[0] };
  const tabStop = cellKey(week.includes(wanted.date) ? wanted : { ...wanted, date: week[0] });

  // Crossing into another week replaces the cells, so focus moves once the new ones exist.
  React.useLayoutEffect(() => {
    if (!focusAfterRender.current) return;
    grid.current?.querySelector<HTMLElement>(`[data-cell="${focusAfterRender.current}"]`)?.focus();
    focusAfterRender.current = null;
  });

  const handleKeyDown = (event: React.KeyboardEvent, from: CellPosition) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const next = cellAfterKey(event.key, from, repIds, plan.days, week);
    if (!next) return;
    event.preventDefault();
    focusAfterRender.current = cellKey(next);
    setFocused(next);
    if (!week.includes(next.date)) onShowDate(next.date);
  };

  return (
    <MotionConfig reducedMotion="user" transition={RING_TRANSITION}>
      <div
        ref={grid}
        role="grid"
        aria-label={`Routes from ${fullDay(week[0])} to ${fullDay(week[week.length - 1])}`}
        className="@container/calendar flex flex-col gap-1.5"
        style={{ "--days": week.length } as React.CSSProperties}
      >
        <div role="row" className={cn(ROW_GRID, "sticky top-0 z-10 bg-bg pb-0.5")}>
          <span role="columnheader" className="sr-only">Rep</span>
          <span aria-hidden />
          {week.map((day) => (
            <DayHeading key={day} day={day} isToday={day === today} />
          ))}
        </div>
        {plan.reps.map((rep, index) => (
          <div key={rep.id} role="row" className={ROW_GRID}>
            <RepHeading
              rep={rep}
              totals={plan.repTotals[index]}
              pressed={selection.repId === rep.id && selection.date === null}
              onToggle={(pressed) => onSelectRep(pressed ? rep.id : null)}
            />
            {week.map((date) => {
              const position = { repId: rep.id, date };
              return (
                <div key={date} role="gridcell" aria-selected={selection.repId === rep.id && selection.date === date}>
                  <DayCell
                    plan={plan}
                    rep={rep}
                    date={date}
                    routeDay={findDay(rep.id, date)}
                    selected={selection.repId === rep.id && selection.date === date}
                    data-cell={cellKey(position)}
                    tabIndex={cellKey(position) === tabStop ? 0 : -1}
                    onFocus={() => setFocused(position)}
                    onKeyDown={(event) => handleKeyDown(event, position)}
                    onClick={() => onSelectCell(position)}
                  />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </MotionConfig>
  );
}

const ROW_GRID = "grid grid-cols-[7.5rem_repeat(var(--days),minmax(0,1fr))] gap-1.5 @min-[60rem]/calendar:grid-cols-[10.5rem_repeat(var(--days),minmax(0,1fr))]";

function DayHeading({ day, isToday }: { day: Day; isToday: boolean }) {
  return (
    <span
      role="columnheader"
      aria-current={isToday ? "date" : undefined}
      className={cn("flex items-baseline gap-1.5 truncate px-2 text-small @max-[38rem]/calendar:gap-1 @max-[38rem]/calendar:px-1", isToday ? "font-medium text-accent-text" : "text-fg-3")}
    >
      <span className={cn("font-medium", !isToday && "text-fg-2")}>{weekdayShort(day)}</span>
      <span className="@max-[38rem]/calendar:hidden">{dayAndMonth(day)}</span>
      <span className="@min-[38rem]/calendar:hidden">{Number(day.slice(DAY_OF_MONTH))}</span>
      {isToday ? <span className="rounded-inner bg-accent-subtle px-1.5 text-caption @max-[52rem]/calendar:sr-only">Today</span> : null}
    </span>
  );
}

interface RepHeadingProps {
  rep: PlanRep;
  totals: RepTotals | undefined;
  pressed: boolean;
  onToggle: (pressed: boolean) => void;
}

/** Names the row. Pressing it leaves only this rep's leads on the map. */
function RepHeading({ rep, totals, pressed, onToggle }: RepHeadingProps) {
  return (
    <div role="rowheader" className="min-w-0">
      <button
        type="button"
        aria-pressed={pressed}
        aria-label={`Show only ${rep.name} on the map`}
        onClick={() => onToggle(!pressed)}
        className="focus-ring flex size-full min-w-0 items-center gap-2.5 rounded-control px-2 text-left transition-colors duration-quick hover:bg-hover aria-pressed:bg-fill-2"
      >
        <RepAvatar rep={rep} className="@max-[60rem]/calendar:size-6 @max-[60rem]/calendar:text-[11px]" aria-hidden />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-small font-medium text-fg">
            <span className="@max-[60rem]/calendar:hidden">{rep.name}</span>
            <span className="@min-[60rem]/calendar:hidden">{rep.name.split(" ")[0]}</span>
          </span>
          {totals ? (
            <span className="truncate text-caption text-fg-3">
              {plural(totals.visits, "visit")}
              <span className="@max-[60rem]/calendar:hidden">, {formatCount(totals.points)} pts</span>
            </span>
          ) : null}
        </span>
      </button>
    </div>
  );
}

interface DayCellProps extends React.ComponentProps<"button"> {
  plan: PlanView;
  rep: PlanRep;
  date: Day;
  routeDay: RouteDayView | undefined;
  selected: boolean;
}

function describeDay(rep: PlanRep, date: Day, routeDay: RouteDayView | undefined, doneCount: number): string {
  const day = `${rep.name}, ${fullDay(date)}`;
  if (!routeDay || routeDay.stops.length === 0) return `${day}: no visits`;
  const { stops, totals } = routeDay;
  const done = doneCount > 0 ? `, ${doneCount} done` : "";
  return `${day}: ${plural(stops.length, "stop")}${done}, ${plural(totals.points, "point")}, ${formatKm(totals.km)} km, back at ${totals.returnTime}`;
}

function DayCell({ plan, rep, date, routeDay, selected, ...props }: DayCellProps) {
  const stops = routeDay?.stops ?? [];
  const doneCount = stops.filter((stop) => stop.status === "VISITED").length;
  const isEmpty = !routeDay || stops.length === 0;
  return (
    <button
      type="button"
      aria-label={describeDay(rep, date, routeDay, doneCount)}
      className={cn(
        "focus-ring @container/cell relative flex h-[4.75rem] w-full min-w-0 flex-col justify-between rounded-control px-2 py-2 text-left transition-colors duration-quick",
        isEmpty ? "hover:bg-hover" : "bg-fill hover:bg-fill-2",
      )}
      {...props}
    >
      {selected ? (
        <motion.span layoutId="selected-day" aria-hidden className="absolute inset-0 rounded-control bg-accent-subtle ring-2 ring-accent ring-inset" />
      ) : null}
      {isEmpty ? (
        <span className="relative m-auto text-small text-fg-3">Free</span>
      ) : (
        <>
          <span className="relative flex w-full items-baseline justify-between gap-1 text-small text-fg-2">
            <span className="truncate">
              <span className="font-mono font-medium text-fg tabular">{stops.length}</span>
              <span className="@max-[3.25rem]/cell:hidden"> {stops.length === 1 ? "stop" : "stops"}</span>
            </span>
            <span className="hidden shrink-0 @min-[6.25rem]/cell:inline">
              <span className="font-mono tabular">{routeDay.totals.points}</span> pts
            </span>
          </span>
          <DayTimeline routeDay={routeDay} rules={plan.rules} leads={plan.leads} color={rep.color} />
          <span className="relative flex w-full items-center justify-between gap-2 text-caption text-fg-3">
            <span className={cn("truncate", doneCount > 0 && "@max-[5rem]/cell:hidden")}>
              <span className={cn("hidden", doneCount > 0 ? "@min-[7.5rem]/cell:inline" : "@min-[5.5rem]/cell:inline")}>Back </span>
              <span className="font-mono tabular">{routeDay.totals.returnTime}</span>
            </span>
            {doneCount > 0 ? (
              <span className="flex shrink-0 items-center gap-0.5 font-medium text-success-text">
                <Check className="size-3" />
                <span className="font-mono tabular">{doneCount}</span>
                <span className="hidden @min-[9rem]/cell:inline">&nbsp;done</span>
              </span>
            ) : null}
          </span>
        </>
      )}
    </button>
  );
}
