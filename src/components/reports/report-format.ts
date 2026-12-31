import { format, parseISO } from "date-fns";
import type { Day, ReportRange } from "@/server/types";

export const RANGE_OPTIONS: { value: ReportRange; label: string }[] = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "all", label: "All time" },
];

const percentFormat = new Intl.NumberFormat("en-GB", { style: "percent", maximumFractionDigits: 0 });

/** "14%", or "None yet" before any visit happened. */
export function formatConversion(value: number | null): string {
  return value === null ? "None yet" : percentFormat.format(value);
}

/** "4 Jan" on the chart axis. */
export function formatShortDay(day: Day): string {
  return format(parseISO(day), "d MMM");
}

/** "Mon 4 January" in the tooltip. */
export function formatTooltipDay(day: Day): string {
  return format(parseISO(day), "EEE d MMMM");
}

/** "4 Dec to 2 Jan 2027", the period a report covers. */
export function formatPeriod(from: Day | null, to: Day): string {
  const end = format(parseISO(to), "d MMM yyyy");
  return from ? `${format(parseISO(from), "d MMM")} to ${end}` : `Up to ${end}`;
}
