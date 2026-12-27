import { format, parseISO } from "date-fns";
import type { Day } from "@/server/types";

/** @returns The day as a local date, which is what the calendar works with */
export const toLocalDate = (day: Day): Date => parseISO(day);

/** @returns The picked calendar date as "YYYY-MM-DD" */
export const fromLocalDate = (date: Date): Day => format(date, "yyyy-MM-dd");

/** "Fri 8 Jan" */
export const shortDay = (day: Day): string => format(toLocalDate(day), "EEE d MMM");
