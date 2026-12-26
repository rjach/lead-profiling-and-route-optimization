"use client";

import * as React from "react";
import type { Day } from "@/server/types";

/**
 * Which week the calendar shows. It follows the selected day, and the manager
 * can page away to look around until another day is selected.
 *
 * @param anchor - The selected day, or the day to start from
 */
export function useWeekPaging(weeks: readonly (readonly Day[])[], anchor: Day) {
  const [browsed, setBrowsed] = React.useState<{ index: number; anchor: Day } | null>(null);
  const weekOf = (date: Day) => Math.max(0, weeks.findIndex((week) => week.includes(date)));
  const show = (index: number) => setBrowsed({ index, anchor });
  const index = browsed?.anchor === anchor ? browsed.index : weekOf(anchor);
  return {
    // A plan that shrank after a refresh must not leave the page past the end.
    index: Math.min(index, weeks.length - 1),
    show,
    showDate: (date: Day) => show(weekOf(date)),
  };
}
