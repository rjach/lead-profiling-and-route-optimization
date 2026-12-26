import type { PlanRules } from "./types";

/** A morning round: three hours, five visits of twenty minutes. */
export const DEFAULT_PLAN_RULES: PlanRules = {
  shiftStart: "09:00",
  shiftEnd: "12:00",
  visitMinutes: 20,
  maxStopsPerDay: 5,
  minutesPerKm: 5,
};
