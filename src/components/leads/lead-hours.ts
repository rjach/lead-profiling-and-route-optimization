import { OFFICE_TIME_ZONE } from "@/lib/config";
import { WEEKDAYS, type DayHours, type Weekday } from "@/lib/leads/opening-hours";
import type { LeadView, WeeklyHours } from "@/server/types";

const MINUTES_PER_HOUR = 60;
const DAY_START = "00:00";
/** Hours are stored inside one day, so a place that never closes ends at the last minute. */
const DAY_ENDS = ["23:59", "24:00"];

export const WEEKDAY_NAMES: Record<Weekday, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

/** The day and time on the office clock. */
export interface OfficeClock {
  weekday: Weekday;
  /** Minutes since midnight. */
  minutes: number;
}

const clockFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: OFFICE_TIME_ZONE,
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** @returns The weekday and time at the office, whatever time zone the browser is in */
export function toOfficeClock(now: Date): OfficeClock {
  const parts = Object.fromEntries(clockFormat.formatToParts(now).map((part) => [part.type, part.value]));
  const weekday = WEEKDAYS.find((day) => day === parts.weekday.toLowerCase()) ?? WEEKDAYS[0];
  return { weekday, minutes: Number(parts.hour) * MINUTES_PER_HOUR + Number(parts.minute) };
}

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * MINUTES_PER_HOUR + minutes;
}

/** @returns "09:00 to 18:00", "Open all day" or "Closed" */
export function formatDayHours(day: DayHours | null): string {
  if (!day) return "Closed";
  if (day.opens === DAY_START && DAY_ENDS.includes(day.closes)) return "Open all day";
  return `${day.opens} to ${day.closes}`;
}

/** @returns Today's hours as the table shows them */
export function formatToday(hours: WeeklyHours | null, clock: OfficeClock): string {
  if (!hours) return "Hours not listed";
  const today = hours[clock.weekday];
  return today ? formatDayHours(today) : "Closed today";
}

/** @returns True when the lead is known to be open at this moment */
export function isOpenNow(lead: Pick<LeadView, "openingHours">, clock: OfficeClock): boolean {
  const today = lead.openingHours?.[clock.weekday];
  if (!today) return false;
  return clock.minutes >= toMinutes(today.opens) && clock.minutes < toMinutes(today.closes);
}
