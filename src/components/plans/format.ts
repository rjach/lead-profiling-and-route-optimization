import type { BacklogReason, Day, PlanHorizon, PlanTotals, VisitStatus } from "@/server/types";

const PERCENT = 100;
const MINUTES_PER_HOUR = 60;
const DAYS_IN_WEEK = 7;
const SUNDAY_TO_MONDAY_SHIFT = 6;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Plan days are calendar days without a time zone, so they are always read as UTC.
const formatWith = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" });
  return (day: Day) => formatter.format(toUtc(day));
};

const toUtc = (day: Day) => new Date(`${day}T00:00:00.000Z`);

/** "Mon" */
export const weekdayShort = formatWith({ weekday: "short" });
/** "Monday" */
export const weekdayLong = formatWith({ weekday: "long" });
/** "28 Dec" */
export const dayAndMonth = formatWith({ day: "numeric", month: "short" });
/** "January 2027" */
export const monthAndYear = formatWith({ month: "long", year: "numeric" });
const dayMonthYear = formatWith({ day: "numeric", month: "short", year: "numeric" });

/** "Monday 28 Dec" */
export function fullDay(day: Day): string {
  return `${weekdayLong(day)} ${dayAndMonth(day)}`;
}

/** "28 Dec to 1 Jan 2027" */
export function dayRange(start: Day, end: Day): string {
  return `${dayAndMonth(start)} to ${dayMonthYear(end)}`;
}

/** "1 visit", "12 visits" */
export function plural(count: number, noun: string): string {
  return `${formatCount(count)} ${noun}${count === 1 ? "" : "s"}`;
}

const countFormat = new Intl.NumberFormat("en-GB");
const kmFormat = new Intl.NumberFormat("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const formatCount = (value: number) => countFormat.format(value);
export const formatKm = (value: number) => kmFormat.format(value);

/** "45 min", "2 h", "1 h 20 min" */
export function formatMinutes(total: number): string {
  const minutes = Math.round(total);
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** @returns Minutes since midnight for "HH:MM" */
export function clockToMinutes(clock: string): number {
  const [hours, minutes] = clock.split(":").map(Number);
  return hours * MINUTES_PER_HOUR + minutes;
}

/**
 * Score as a share of the best any plan could reach. Rounded down, so only a
 * plan that really reaches the ceiling reads 100.
 */
export function ceilingShare({ points, ceilingPoints }: PlanTotals): number | null {
  if (ceilingPoints <= 0) return null;
  return Math.min(PERCENT, Math.floor((points / ceilingPoints) * PERCENT));
}

/** With the same points on both sides, the driving is what tells the plans apart. */
function kmComparison(km: number, baselineKm: number): string {
  const saved = Math.round(baselineKm - km);
  if (saved <= 0) return "Same points as visiting nearest first";
  return `${formatCount(saved)} km less driving than visiting nearest first`;
}

/** What planning won over sending every rep to the nearest lead each time. */
export function baselineComparison({ points, baselinePoints, km, baselineKm }: PlanTotals): string {
  if (baselinePoints <= 0) return "No comparison with visiting nearest first";
  const gain = Math.round(((points - baselinePoints) / baselinePoints) * PERCENT);
  if (gain === 0) return kmComparison(km, baselineKm);
  return `${Math.abs(gain)}% ${gain > 0 ? "more" : "fewer"} points than visiting nearest first`;
}

export const HORIZON_LABEL: Record<PlanHorizon, string> = { WEEK: "1 week", MONTH: "1 month", CUSTOM: "Custom length" };

export const STATUS_LABEL: Record<VisitStatus, string> = {
  PLANNED: "Planned",
  VISITED: "Visited",
  SKIPPED: "Skipped",
  NOT_INTERESTED: "Not interested",
};

export const BACKLOG_REASON_LABEL: Record<BacklogReason, string> = {
  HORIZON_FULL: "No room left in this plan",
  TOO_FAR: "Too far to reach in one shift",
  HOURS_DO_NOT_FIT: "Opening hours do not fit the shift",
};

/** Group a plan's working days into calendar weeks, Monday first. */
export function groupWeeks(days: readonly Day[]): Day[][] {
  const weeks = new Map<number, Day[]>();
  for (const day of days) {
    const date = toUtc(day);
    const weekday = (date.getUTCDay() + SUNDAY_TO_MONDAY_SHIFT) % DAYS_IN_WEEK;
    const monday = date.getTime() - weekday * MS_PER_DAY;
    weeks.set(monday, [...(weeks.get(monday) ?? []), day]);
  }
  return [...weeks.values()];
}
