import { DEFAULT_PLAN_RULES } from "@/lib/engine/rules";
import type { PlanRules } from "@/lib/engine/types";

/**
 * The office of the sample day on the landing page. Each team sets its own office in Settings;
 * nothing in the app plans from this pin.
 */
export const SAMPLE_OFFICE = {
  name: "NEPA Works, Jaya Bageshwori Road, Kathmandu",
  lat: 27.7117214,
  lng: 85.3405461,
} as const;

/** Businesses farther than this from the office are not added as leads. */
export const LEAD_SEARCH_RADIUS_KM = 4;

/** The office's time zone. "Today" on a plan means today here, not on the server. */
export const OFFICE_TIME_ZONE = "Asia/Kathmandu";

/** How long a rep is out each day. */
export type PlanShift = "MORNING" | "FULL_DAY";

/** A morning round: 09:00 to 12:00, up to five visits. */
export const MORNING_PLAN_RULES: PlanRules = DEFAULT_PLAN_RULES;

/** A full day out: back at the office by 17:00, up to twelve visits. */
export const FULL_DAY_PLAN_RULES: PlanRules = {
  ...DEFAULT_PLAN_RULES,
  shiftEnd: "17:00",
  maxStopsPerDay: 12,
};

export const PLAN_RULES_BY_SHIFT: Record<PlanShift, PlanRules> = {
  MORNING: MORNING_PLAN_RULES,
  FULL_DAY: FULL_DAY_PLAN_RULES,
};
