import type { OpeningPeriod, OpeningPoint } from "./google-places";

export type DayHours = { opens: string; closes: string };

export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

/** One open window per weekday. A null day means closed. */
export type WeeklyHours = Record<Weekday, DayHours | null>;

// Google numbers weekdays from Sunday = 0.
const GOOGLE_DAY_NUMBER: Record<Weekday, number> = {
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
  sun: 0,
};

const MINUTES_PER_DAY = 24 * 60;
const MINUTES_PER_WEEK = 7 * MINUTES_PER_DAY;
const LAST_MINUTE_OF_DAY = MINUTES_PER_DAY - 1;

/** An open stretch as [start, end) minutes counted from Sunday 00:00. */
type OpenWindow = [start: number, end: number];

/**
 * Turn Google's opening periods into one open window per weekday.
 *
 * A day keeps only its longest open stretch, because routes work with a single
 * window per day. Several businesses list a short overnight gap, so the longest
 * stretch is the real trading day rather than the hours before dawn.
 *
 * @param periods - `regularOpeningHours.periods` from a Places record
 * @returns Hours per weekday, or null when Google lists no hours
 */
export function toWeeklyHours(periods: OpeningPeriod[] | undefined): WeeklyHours | null {
  if (!periods || periods.length === 0) return null;
  const windows = openWindows(periods);
  const hours = {} as WeeklyHours;
  for (const day of WEEKDAYS) {
    hours[day] = longestWindowOn(GOOGLE_DAY_NUMBER[day], windows);
  }
  return hours;
}

function openWindows(periods: OpeningPeriod[]): OpenWindow[] {
  // Google marks a place that never closes as a period with no close time.
  if (periods.some((period) => period.close === undefined)) {
    return [[0, MINUTES_PER_WEEK]];
  }
  const windows: OpenWindow[] = [];
  for (const period of periods) {
    const start = minuteOfWeek(period.open);
    let end = minuteOfWeek(period.close as OpeningPoint);
    if (end <= start) end += MINUTES_PER_WEEK;
    // A period can run past Saturday midnight, so it is also laid over the
    // week before to cover the days at the start of the week.
    windows.push([start, end], [start - MINUTES_PER_WEEK, end - MINUTES_PER_WEEK]);
  }
  return windows;
}

function longestWindowOn(googleDay: number, windows: OpenWindow[]): DayHours | null {
  const dayStart = googleDay * MINUTES_PER_DAY;
  const dayEnd = dayStart + MINUTES_PER_DAY;
  let longest: OpenWindow | null = null;
  for (const [start, end] of windows) {
    if (start >= dayEnd || end <= dayStart) continue;
    const window: OpenWindow = [Math.max(start, dayStart) - dayStart, Math.min(end, dayEnd) - dayStart];
    if (longest === null || isLongerOrEarlier(window, longest)) longest = window;
  }
  if (longest === null) return null;
  return { opens: clock(longest[0]), closes: clock(Math.min(longest[1], LAST_MINUTE_OF_DAY)) };
}

function isLongerOrEarlier(candidate: OpenWindow, current: OpenWindow): boolean {
  const candidateLength = candidate[1] - candidate[0];
  const currentLength = current[1] - current[0];
  if (candidateLength !== currentLength) return candidateLength > currentLength;
  return candidate[0] < current[0];
}

function minuteOfWeek(point: OpeningPoint): number {
  return (point.day ?? 0) * MINUTES_PER_DAY + (point.hour ?? 0) * 60 + (point.minute ?? 0);
}

function clock(minuteOfDay: number): string {
  const hours = String(Math.floor(minuteOfDay / 60)).padStart(2, "0");
  const minutes = String(minuteOfDay % 60).padStart(2, "0");
  return `${hours}:${minutes}`;
}
