import { differenceInCalendarDays, format, parseISO } from "date-fns";
import type { Day, OverviewRoute, PlanProgress } from "@/server/types";

/** @returns "Monday 28 December" */
export function formatLongDay(day: Day): string {
  return format(parseISO(day), "EEEE d MMMM");
}

/** @returns "28 Dec to 1 Jan" */
export function formatDayRange(start: Day, end: Day): string {
  return `${format(parseISO(start), "d MMM")} to ${format(parseISO(end), "d MMM")}`;
}

/** @returns "Tomorrow", or "On Monday 28 December" for a later day */
export function describeNextDay(date: Day, today: Day): string {
  const isTomorrow = differenceInCalendarDays(parseISO(date), parseISO(today)) === 1;
  return isTomorrow ? "Tomorrow" : `On ${formatLongDay(date)}`;
}

/** @returns "1 visit", "14 visits", "1,204 visits" */
export function countOf(count: number, singular: string, plural = `${singular}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`;
}

/** @returns "3 reps visit 14 leads" */
export function describeRoutes(routes: readonly OverviewRoute[]): string {
  const busy = routes.filter((route) => route.stops.length > 0);
  const stopCount = busy.reduce((sum, route) => sum + route.stops.length, 0);
  return `${countOf(busy.length, "rep")} ${busy.length === 1 ? "visits" : "visit"} ${countOf(stopCount, "lead")}`;
}

/** @returns How far the day has got: "2 visits are done, 1 was skipped." */
export function describeProgress(routes: readonly OverviewRoute[]): string {
  const stops = routes.flatMap((route) => route.stops);
  const done = stops.filter((stop) => stop.status === "VISITED").length;
  const skipped = stops.filter((stop) => stop.status === "SKIPPED").length;
  const refused = stops.filter((stop) => stop.status === "NOT_INTERESTED").length;
  if (done === stops.length) return "All of them are done.";
  const parts = [done === 0 ? "None are done yet" : `${countOf(done, "visit")} ${done === 1 ? "is" : "are"} done`];
  if (skipped > 0) parts.push(`${skipped} ${skipped === 1 ? "was" : "were"} skipped`);
  if (refused > 0) parts.push(`${refused} said no`);
  return `${parts.join(", ")}.`;
}

/** @returns Every stop in the plan, whatever its status */
export function totalStops(progress: PlanProgress): number {
  return progress.planned + progress.visited + progress.skipped + progress.notInterested;
}
