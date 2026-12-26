import { WEEKDAYS } from "@/lib/leads/opening-hours";
import type { Day, PlanLead } from "@/server/types";

// Days are calendar dates without a time, so they are read and written in UTC to never shift.
const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" });
  return (day: Day) => formatter.format(new Date(`${day}T00:00:00Z`));
};

/** "Monday 28 December" */
export const formatLongDay = format({ weekday: "long", day: "numeric", month: "long" });
/** "Mon" */
export const formatWeekday = format({ weekday: "short" });
/** "28" */
export const formatDayNumber = format({ day: "numeric" });
const formatWeekdayName = format({ weekday: "long" });

const DAYS_PER_WEEK = 7;
const ALL_DAY_FROM = "00:00";
const ALL_DAY_UNTIL = "23:59";

/** @returns The lead's opening hours on that day, in words */
export function describeHours(openingHours: PlanLead["openingHours"], day: Day): string {
  if (!openingHours) return "Opening hours not listed";
  // getUTCDay counts from Sunday, WEEKDAYS from Monday.
  const weekday = WEEKDAYS[(new Date(`${day}T00:00:00Z`).getUTCDay() + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK];
  const hours = openingHours[weekday];
  if (!hours) return `Closed on ${formatWeekdayName(day)}s`;
  if (hours.opens === ALL_DAY_FROM && hours.closes === ALL_DAY_UNTIL) return "Open all day";
  return `Open ${hours.opens} to ${hours.closes}`;
}

/** @returns "1.2 km", or "350 m" for a short walk */
export function formatDistance(km: number): string {
  const METRES_PER_KM = 1000;
  const METRE_STEP = 10;
  const metres = Math.round((km * METRES_PER_KM) / METRE_STEP) * METRE_STEP;
  return metres < METRES_PER_KM ? `${metres} m` : `${km.toFixed(1)} km`;
}

/** @returns A `tel:` link with everything a dialler trips over removed */
export function toTelLink(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/** @returns The lead's Google Maps page, or directions to its pin when it has none */
export function toMapsLink({ mapsUrl, lat, lng }: PlanLead): string {
  return mapsUrl ?? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}
