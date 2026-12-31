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

/**
 * How far from the office leads are searched until a team chooses its own radius. Businesses
 * farther than a team's radius are not added as leads.
 */
export const LEAD_SEARCH_RADIUS_KM = 4;

/** The range an admin may set the search radius to. Wider areas need many more Google searches to cover. */
export const MIN_SEARCH_RADIUS_KM = 1;
export const MAX_SEARCH_RADIUS_KM = 20;
/** Radius steps: half a kilometre is fine enough for a city, and keeps the search area key short. */
export const SEARCH_RADIUS_STEP_KM = 0.5;

/** The office's time zone. "Today" on a plan means today here, not on the server. */
export const OFFICE_TIME_ZONE = "Asia/Kathmandu";

/** The currency order values are recorded in, as an ISO 4217 code. */
export const OFFICE_CURRENCY = "NPR";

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

/** How reps get between stops. "drive" covers a motorbike or a car. */
export const TRAVEL_MODES = ["drive", "walk"] as const;
export type PlanTravelMode = (typeof TRAVEL_MODES)[number];

/**
 * Planning pace in minutes per grid km, before real directions refine each day. Riding keeps the
 * planner's city pace of about 12 km/h; walking is about 5 km/h.
 */
export const MINUTES_PER_KM_BY_MODE: Record<PlanTravelMode, number> = { drive: DEFAULT_PLAN_RULES.minutesPerKm, walk: 12 };

/** @returns The working rules for a shift, at the pace of the way the reps travel */
export function planRulesFor(shift: PlanShift, mode: PlanTravelMode): PlanRules {
  return { ...PLAN_RULES_BY_SHIFT[shift], minutesPerKm: MINUTES_PER_KM_BY_MODE[mode] };
}

/** @returns The way a stored plan's reps travel. Plans made before the choice existed rode. */
export function readTravelMode(stored: string | null | undefined): PlanTravelMode {
  return stored === "walk" ? "walk" : "drive";
}

export const PLAN_RULES_BY_SHIFT: Record<PlanShift, PlanRules> = {
  MORNING: MORNING_PLAN_RULES,
  FULL_DAY: FULL_DAY_PLAN_RULES,
};
