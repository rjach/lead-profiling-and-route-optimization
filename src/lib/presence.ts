/**
 * Who has Rounds open. An open tab polls every 10 seconds; each poll stamps the person's last
 * active time, at most once per `ACTIVE_STAMP_EVERY_MS` to keep database writes low.
 */

/** Stamps closer together than this are skipped: the time shown is at most this much old. */
export const ACTIVE_STAMP_EVERY_MS = 30_000;

/**
 * Seen within this window and the rep counts as online. Covers the stamp interval plus a missed
 * poll or two on a weak signal; a closed or backgrounded app drops out within it.
 */
export const ONLINE_WINDOW_MS = 90_000;

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const DAYS_SHOWN_AS_AGO = 7;

const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

/** @returns The latest of the given times, or null when there are none */
export function latest(times: readonly (Date | null | undefined)[]): Date | null {
  let newest: Date | null = null;
  for (const time of times) {
    if (time && (!newest || time > newest)) newest = time;
  }
  return newest;
}

/** @returns Whether someone last seen at `lastActive` still counts as online at `now` */
export function isOnline(lastActive: Date | null, now: Date): boolean {
  return lastActive !== null && now.getTime() - lastActive.getTime() < ONLINE_WINDOW_MS;
}

/**
 * A short "when", for a line like "Active 5 min ago".
 *
 * @returns "just now", "5 min ago", "3 h ago", "2 d ago", or "on 12 Dec" past a week
 */
export function activeAgo(lastActive: Date, now: Date): string {
  const elapsed = Math.max(0, now.getTime() - lastActive.getTime());
  if (elapsed < MINUTE_MS) return "just now";
  if (elapsed < HOUR_MS) return `${Math.floor(elapsed / MINUTE_MS)} min ago`;
  if (elapsed < DAY_MS) return `${Math.floor(elapsed / HOUR_MS)} h ago`;
  if (elapsed < DAYS_SHOWN_AS_AGO * DAY_MS) return `${Math.floor(elapsed / DAY_MS)} d ago`;
  return `on ${dayMonth.format(lastActive)}`;
}
