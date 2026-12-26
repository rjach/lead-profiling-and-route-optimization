import { OFFICE_TIME_ZONE } from "@/lib/config";

import type { Day } from "./types";

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_LENGTH = "YYYY-MM-DD".length;
const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;

// en-CA formats a date as YYYY-MM-DD.
const officeDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: OFFICE_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** @returns The UTC calendar day of a date, which is how plan dates are stored */
export function toDay(date: Date): Day {
  return date.toISOString().slice(0, DAY_LENGTH);
}

/**
 * @param day - "YYYY-MM-DD"
 * @returns The day at UTC midnight, or null when it is not a real calendar day
 */
export function fromDay(day: string): Date | null {
  if (!DAY_PATTERN.test(day)) return null;
  const date = new Date(`${day}T00:00:00.000Z`);
  // 2027-02-30 parses to 2 March, so a real day must survive the round trip.
  const isRealDay = !Number.isNaN(date.getTime()) && toDay(date) === day;
  return isRealDay ? date : null;
}

/** @returns The calendar day it is at the office right now */
export function officeToday(now: Date = new Date()): Day {
  return officeDayFormat.format(now);
}

/** @returns True when the text has the shape of a database id, so it is safe to query with */
export function isObjectId(id: unknown): id is string {
  return typeof id === "string" && OBJECT_ID_PATTERN.test(id);
}
