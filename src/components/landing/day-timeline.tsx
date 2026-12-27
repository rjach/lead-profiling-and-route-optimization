"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";
import { focusHandlers, useStopFocus } from "./focus-store";
import type { SampleDay, SampleStop } from "./sample-day";

const MINUTES_PER_HOUR = 60;
const TICK_MINUTES = 30;

function toMinutes(clock: string): number {
  const [hours, minutes] = clock.split(":").map(Number);
  return hours * MINUTES_PER_HOUR + minutes;
}

type Segment = { kind: "travel" | "wait" | "visit"; from: number; to: number; stop?: SampleStop };

/** The day as back-to-back pieces: drive, wait for opening, visit, and the drive home. */
function segmentsOf(day: SampleDay): Segment[] {
  const segments: Segment[] = [];
  let clock = toMinutes(day.shiftStart);
  for (const stop of day.stops) {
    const arrive = toMinutes(stop.arrive);
    const start = toMinutes(stop.start);
    segments.push({ kind: "travel", from: clock, to: arrive });
    if (start > arrive) segments.push({ kind: "wait", from: arrive, to: start, stop });
    segments.push({ kind: "visit", from: start, to: toMinutes(stop.finish), stop });
    clock = toMinutes(stop.finish);
  }
  segments.push({ kind: "travel", from: clock, to: toMinutes(day.totals.returnTime) });
  return segments;
}

const TRAVEL_STYLE: React.CSSProperties = {
  backgroundImage: "repeating-linear-gradient(135deg, var(--line-strong) 0 1px, transparent 1px 5px)",
};

function Track({ day }: { day: SampleDay }) {
  const { focusedId, setFocusedId } = useStopFocus();
  const start = toMinutes(day.shiftStart);
  const span = toMinutes(day.shiftEnd) - start;
  const pct = (minute: number) => `${((minute - start) / span) * 100}%`;
  const ticks: number[] = [];
  for (let minute = start; minute <= start + span; minute += TICK_MINUTES) ticks.push(minute);
  const back = toMinutes(day.totals.returnTime);

  return (
    <div aria-hidden>
      <div className="relative h-11 overflow-hidden rounded-control bg-fill">
        {segmentsOf(day).map((segment, index) => {
          const isFocused = segment.stop?.id === focusedId;
          const dimmed = focusedId !== null && segment.kind === "visit" && !isFocused;
          return (
            <div
              key={index}
              className={cn(
                "absolute inset-y-0 transition-opacity duration-quick",
                segment.kind === "travel" && "bg-fill",
                segment.kind === "wait" && "bg-warning-subtle",
                segment.kind === "visit" &&
                  "grid place-items-center bg-accent font-mono text-caption font-medium tabular text-accent-fg shadow-[inset_1px_0_0_var(--bg),inset_-1px_0_0_var(--bg)]",
                dimmed && "opacity-35",
              )}
              style={{ left: pct(segment.from), width: pct(start + segment.to - segment.from), ...(segment.kind === "travel" ? TRAVEL_STYLE : null) }}
              {...(segment.kind === "visit" && segment.stop ? focusHandlers(segment.stop.id, setFocusedId) : null)}
            >
              {segment.kind === "visit" ? segment.stop?.order : null}
            </div>
          );
        })}
        <div className="absolute inset-y-0 border-l border-dashed border-fg-3" style={{ left: pct(back) }} />
      </div>
      <div className="relative mt-2 h-4">
        {ticks.map((minute) => (
          <span
            key={minute}
            className={cn(
              "absolute font-mono text-caption tabular text-fg-3",
              minute === start ? "translate-x-0" : minute === start + span ? "-translate-x-full" : "-translate-x-1/2",
              minute % MINUTES_PER_HOUR !== 0 && "max-sm:hidden",
            )}
            style={{ left: pct(minute) }}
          >
            {String(Math.floor(minute / MINUTES_PER_HOUR)).padStart(2, "0")}:{String(minute % MINUTES_PER_HOUR).padStart(2, "0")}
          </span>
        ))}
      </div>
    </div>
  );
}

function Legend({ day }: { day: SampleDay }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-small text-fg-2">
      <li className="flex items-center gap-2">
        <span className="h-2.5 w-4 rounded-[3px] bg-fill" style={TRAVEL_STYLE} aria-hidden />
        Driving, {day.minutesPerKm} min per km
      </li>
      <li className="flex items-center gap-2">
        <span className="h-2.5 w-4 rounded-[3px] bg-warning-subtle" aria-hidden />
        Waiting for opening
      </li>
      <li className="flex items-center gap-2">
        <span className="h-2.5 w-4 rounded-[3px] bg-accent" aria-hidden />
        Visit, {day.visitMinutes} min
      </li>
      <li className="flex items-center gap-2">
        <span className="h-3 border-l border-dashed border-fg-3" aria-hidden />
        Back at the office
      </li>
    </ul>
  );
}

const cell = "py-3 pr-4 align-top last:pr-0";

function StopRow({ stop }: { stop: SampleStop }) {
  const { focusedId, setFocusedId } = useStopFocus();
  const focused = focusedId === stop.id;
  return (
    <tr
      tabIndex={0}
      className={cn(
        "border-t border-line outline-none transition-colors duration-quick focus-visible:bg-accent-subtle",
        focused ? "bg-accent-subtle" : "hover:bg-hover",
      )}
      {...focusHandlers(stop.id, setFocusedId)}
    >
      <td className={cn(cell, "w-10 pl-3")}>
        <span
          className={cn(
            "grid size-6 place-items-center rounded-full font-mono text-caption font-medium tabular transition-colors duration-quick",
            focused ? "bg-accent text-accent-fg" : "bg-fill-2 text-fg",
          )}
        >
          {stop.order}
        </span>
      </td>
      <td className={cell}>
        <p className="text-body font-medium text-fg">{stop.trade}</p>
        <p className="mt-0.5 text-small text-fg-3 max-sm:hidden">
          {stop.hoursKnown ? stop.reasons.join(". ") : `${stop.reasons.join(". ")}. Hours unknown, assumed open`}
        </p>
      </td>
      <td className={cn(cell, "max-md:hidden")}>
        <Badge variant="band" band={stop.band} />
      </td>
      <td className={cn(cell, "font-mono tabular text-fg-2 max-sm:hidden")}>{stop.arrive}</td>
      <td className={cn(cell, "font-mono tabular whitespace-nowrap text-fg")}>
        {stop.start} <span className="text-fg-3">to</span> {stop.finish}
      </td>
      <td className={cn(cell, "text-right font-mono tabular text-fg-2 max-sm:hidden")}>
        {stop.waitMinutes > 0 ? <span className="text-warning-text">{stop.waitMinutes} min</span> : <span className="text-fg-3">0</span>}
      </td>
      <td className={cn(cell, "pr-3 text-right font-mono tabular text-fg-2 max-lg:hidden")}>{stop.legKm.toFixed(1)}</td>
    </tr>
  );
}

/** The example morning as a timeline bar and the itinerary table a rep would follow. */
export function DayTimeline({ day }: { day: SampleDay }) {
  const returnLegKm = day.totals.km - day.stops.reduce((sum, stop) => sum + stop.legKm, 0);
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <Track day={day} />
        <Legend day={day} />
      </div>
      <div className="-mx-3 overflow-x-auto sm:mx-0">
        <table className="w-full border-collapse text-left text-body">
          <caption className="sr-only">
            Example {day.dateLabel} morning: stops in visiting order with arrival, visit time, waiting and distance
          </caption>
          <thead>
            <tr className="text-caption text-fg-3">
              <th scope="col" className="py-2 pl-3 font-medium">
                <span className="sr-only">Order</span>
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">Business</th>
              <th scope="col" className="py-2 pr-4 font-medium max-md:hidden">Priority</th>
              <th scope="col" className="py-2 pr-4 font-medium max-sm:hidden">Arrive</th>
              <th scope="col" className="py-2 pr-4 font-medium">Visit</th>
              <th scope="col" className="py-2 pr-4 text-right font-medium max-sm:hidden">Wait</th>
              <th scope="col" className="py-2 pr-3 text-right font-medium max-lg:hidden">Km</th>
            </tr>
          </thead>
          <tbody>
            {day.stops.map((stop) => (
              <StopRow key={stop.id} stop={stop} />
            ))}
            <tr className="border-t border-line text-fg-2">
              <td className={cn(cell, "pl-3")} />
              <td className={cell}>Back at the office</td>
              <td className={cn(cell, "max-md:hidden")} />
              <td className={cn(cell, "font-mono tabular max-sm:hidden")}>{day.totals.returnTime}</td>
              <td className={cn(cell, "font-mono tabular text-fg-3")}>
                {day.shiftEnd} <span className="font-sans">shift end</span>
              </td>
              <td className={cn(cell, "max-sm:hidden")} />
              <td className={cn(cell, "pr-3 text-right font-mono tabular max-lg:hidden")}>{returnLegKm.toFixed(1)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
