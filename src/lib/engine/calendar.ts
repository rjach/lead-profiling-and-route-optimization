import { WEEKDAYS, type Weekday } from "@/lib/leads/opening-hours";
import type { PlanHorizon } from "./types";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const WORKING_DAYS_PER_WEEK = 5;
const DAYS_PER_WEEK = 7;
// getUTCDay counts from Sunday = 0, WEEKDAYS from Monday = 0.
const SUNDAY_TO_MONDAY_SHIFT = 6;
const FIRST_WEEKEND_INDEX = 5;

/** @returns 0 for Monday through 6 for Sunday, by the date's UTC day */
export function weekdayIndex(date: Date): number {
  return (date.getUTCDay() + SUNDAY_TO_MONDAY_SHIFT) % DAYS_PER_WEEK;
}

/** @returns The opening-hours key, "mon" to "sun", for the date's UTC day */
export function weekdayKey(date: Date): Weekday {
  return WEEKDAYS[weekdayIndex(date)];
}

/**
 * The Monday to Friday dates a plan covers.
 *
 * @param startDate - First day of the horizon. Only its UTC year, month and day are used.
 * @param horizon - WEEK: the next 5 working days on or after startDate.
 *   MONTH: every working day from startDate up to, not including, the same day next month.
 * @returns Dates at UTC midnight, earliest first
 */
export function workingDays(startDate: Date, horizon: PlanHorizon): Date[] {
  const start = utcMidnight(startDate);
  const days: Date[] = [];
  if (horizon === "WEEK") {
    for (let time = start; days.length < WORKING_DAYS_PER_WEEK; time += MS_PER_DAY) {
      pushIfWorkingDay(days, time);
    }
    return days;
  }
  const end = sameDayNextMonth(startDate);
  for (let time = start; time < end; time += MS_PER_DAY) pushIfWorkingDay(days, time);
  return days;
}

function pushIfWorkingDay(days: Date[], time: number): void {
  const date = new Date(time);
  if (weekdayIndex(date) < FIRST_WEEKEND_INDEX) days.push(date);
}

function utcMidnight(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function sameDayNextMonth(date: Date): number {
  const year = date.getUTCFullYear();
  const nextMonth = date.getUTCMonth() + 1;
  // Day 0 of the month after next is the last day of next month. Clamping to
  // it keeps 31 January from spilling into March.
  const lastDayOfNextMonth = new Date(Date.UTC(year, nextMonth + 1, 0)).getUTCDate();
  return Date.UTC(year, nextMonth, Math.min(date.getUTCDate(), lastDayOfNextMonth));
}
