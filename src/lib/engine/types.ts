import type { LatLng } from "@/lib/geo";
import type { WeeklyHours } from "@/lib/leads/opening-hours";

/** A product line id from `src/lib/leads/catalog.ts`, such as "SHOES" or "CLEANING". */
export type ProductCategory = string;

// String-literal copies of the Prisma enums, so the engine stays free of
// `@prisma/client` while its output still saves without reshaping.
/** WEEK and MONTH are fixed lengths. CUSTOM covers a number of working days the manager types. */
export type PlanHorizon = "WEEK" | "MONTH" | "CUSTOM";
export type BacklogReason = "TOO_FAR" | "HOURS_DO_NOT_FIT" | "HORIZON_FULL";
export type Band = "HIGH" | "MEDIUM" | "LOW";

/** The lead fields the engine reads. */
export type EngineLead = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  categories: ProductCategory[];
  reviewCount: number;
  rating: number | null;
  phone: string | null;
  /** Null when the hours are unknown. A null weekday means closed that day. */
  openingHours: WeeklyHours | null;
};

export type EngineRep = { id: string };

/** Working rules for a plan. Times are 24-hour "HH:MM". Maps onto Prisma `PlanRules`. */
export type PlanRules = {
  shiftStart: string;
  shiftEnd: string;
  visitMinutes: number;
  maxStopsPerDay: number;
  minutesPerKm: number;
};

export type LeadScore = {
  /** Whole points from 0 to 10. */
  points: number;
  band: Band;
  parts: { productFit: number; demand: number; contact: number };
  /** Short sentences a manager reads as "why visit". */
  reasons: string[];
};

export type ScoredLead = EngineLead & { score: LeadScore };

/** One visit with its clock times. Maps onto Prisma `RouteStop`. */
export type TimedStop = {
  leadId: string;
  order: number;
  arrive: string;
  start: string;
  finish: string;
  waitMinutes: number;
  /** Km travelled from the previous stop, or from the office for the first stop. */
  legKm: number;
  points: number;
};

/** Maps onto Prisma `RouteTotals`. */
export type RouteTotals = {
  visits: number;
  points: number;
  km: number;
  driveMinutes: number;
  waitMinutes: number;
  returnTime: string;
};

export type TimedRoute = { stops: TimedStop[]; totals: RouteTotals };

/** One rep's route on one working day. `date` is at UTC midnight. */
export type RouteDayResult = TimedRoute & { repId: string; date: Date };

/** Maps onto Prisma `BacklogItem`. */
export type BacklogEntry = { leadId: string; reason: BacklogReason };

/** Maps onto Prisma `PlanTotals`. */
export type PlanTotals = {
  visits: number;
  points: number;
  km: number;
  ceilingPoints: number;
  baselineVisits: number;
  baselinePoints: number;
  baselineKm: number;
};

export type PlanResult = {
  routeDays: RouteDayResult[];
  backlog: BacklogEntry[];
  totals: PlanTotals;
};

export type PlanInput = {
  leads: EngineLead[];
  reps: EngineRep[];
  /** Working days at UTC midnight, in order. */
  dates: Date[];
  office: LatLng;
  rules: PlanRules;
  /** Wall-clock limit for the improvement search. */
  timeBudgetMs?: number;
  seed?: number;
  /** Cap on improvement rounds. The plan is repeatable only when this, not the clock, ends the search. */
  maxIterations?: number;
};
