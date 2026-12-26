const MINUTES_PER_HOUR = 60;
const CLOCK_PATTERN = /^(\d{1,2}):(\d{2})$/;

/**
 * @param clock - 24-hour "HH:MM"
 * @returns Minutes since midnight
 */
export function toMinutes(clock: string): number {
  const match = CLOCK_PATTERN.exec(clock);
  if (!match) throw new Error(`Invalid clock time "${clock}". Expected 24-hour "HH:MM".`);
  return Number(match[1]) * MINUTES_PER_HOUR + Number(match[2]);
}

/**
 * @param minutes - Whole minutes since midnight
 * @returns The time as 24-hour "HH:MM"
 */
export function toClock(minutes: number): string {
  const hours = String(Math.floor(minutes / MINUTES_PER_HOUR)).padStart(2, "0");
  const rest = String(minutes % MINUTES_PER_HOUR).padStart(2, "0");
  return `${hours}:${rest}`;
}
