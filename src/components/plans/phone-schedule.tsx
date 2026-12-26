"use client";

import * as React from "react";
import Link from "next/link";
import { List, Map as MapIcon, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { Day } from "@/server/types";
import { DayDetails, type DayDetailsProps } from "./day-details";
import { itineraryHref } from "./day-panel";
import { fullDay, weekdayShort } from "./format";
import type { RouteDayLookup } from "./plan-calendar";
import { RepAvatar } from "./rep-identity";
import { WeekPager, type WeekPagerProps } from "./week-pager";

type StopsOrMap = "stops" | "map";

const VIEW_OPTIONS = [
  { value: "stops", label: "Stops", icon: <List aria-hidden /> },
  { value: "map", label: "Map", icon: <MapIcon aria-hidden /> },
] as const;

const FIRST_NAME = 0;
const DAY_OF_MONTH = -2;

export interface PhoneScheduleProps extends DayDetailsProps {
  date: Day;
  today: Day;
  week: readonly Day[];
  pager: WeekPagerProps;
  findDay: RouteDayLookup;
  onSelect: (cell: { repId: string; date: Day }) => void;
  /** Rendered only once asked for, because map tiles are heavy on a phone. */
  renderMap: () => React.ReactNode;
}

/** The schedule on a phone: pick a rep, pick a day, read the stops. The map is one tap away. */
export function PhoneSchedule({ date, today, week, pager, findDay, onSelect, renderMap, ...details }: PhoneScheduleProps) {
  const [view, setView] = React.useState<StopsOrMap>("stops");
  const { plan, rep } = details;
  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Rep" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
        {plan.reps.map((each) => (
          <button
            key={each.id}
            type="button"
            aria-pressed={each.id === rep.id}
            aria-label={each.name}
            onClick={() => onSelect({ repId: each.id, date })}
            className="focus-ring flex h-11 shrink-0 items-center gap-2 rounded-control pr-3 pl-2 text-body font-medium text-fg-2 transition-colors duration-quick aria-pressed:bg-fill-2 aria-pressed:text-fg"
          >
            <RepAvatar rep={each} size="sm" aria-hidden />
            {each.name.split(" ")[FIRST_NAME]}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex justify-center empty:hidden">
          <WeekPager {...pager} />
        </div>
        <div role="group" aria-label="Day" className="flex gap-1">
          {week.map((day) => (
            <DayButton
              key={day}
              day={day}
              isToday={day === today}
              pressed={day === date}
              stopCount={findDay(rep.id, day)?.stops.length ?? 0}
              onClick={() => onSelect({ repId: rep.id, date: day })}
            />
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-title font-semibold text-fg">{fullDay(date)}</h2>
        <SegmentedControl aria-label="Show stops or map" options={VIEW_OPTIONS} value={view} onValueChange={setView} />
      </div>
      {view === "map" ? renderMap() : <DayDetails key={`${rep.id}:${date}`} {...details} />}
      <Button
        leadingIcon={<Smartphone aria-hidden />}
        className="h-11 w-full"
        nativeButton={false}
        render={<Link href={itineraryHref(plan.id, rep.id, date)} />}
      >
        Open what {rep.name.split(" ")[FIRST_NAME]} sees
      </Button>
    </div>
  );
}

interface DayButtonProps {
  day: Day;
  isToday: boolean;
  pressed: boolean;
  stopCount: number;
  onClick: () => void;
}

function DayButton({ day, isToday, pressed, stopCount, onClick }: DayButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-current={isToday ? "date" : undefined}
      aria-label={`${fullDay(day)}, ${stopCount} stops`}
      onClick={onClick}
      className={cn(
        "focus-ring flex h-16 min-w-0 flex-1 flex-col items-center justify-center rounded-control transition-colors duration-quick",
        pressed ? "bg-accent-subtle" : "active:bg-press",
      )}
    >
      <span className={cn("text-caption", isToday ? "font-medium text-accent-text" : "text-fg-3")}>
        {isToday ? "Today" : weekdayShort(day)}
      </span>
      <span className={cn("font-mono text-title font-medium tabular", pressed ? "text-accent-text" : "text-fg")}>
        {Number(day.slice(DAY_OF_MONTH))}
      </span>
      <span className="text-caption text-fg-3">{stopCount === 0 ? "Free" : `${stopCount} stops`}</span>
    </button>
  );
}
