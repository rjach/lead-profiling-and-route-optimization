import type { PlanShift } from "@/lib/config";
import type {
  BacklogReason,
  LeadScore,
  PlanHorizon,
  PlanRules,
  PlanTotals,
  ProductCategory,
  RepCurvePoint,
  RouteTotals,
} from "@/lib/engine";
import type { FindMoreLeadsResult } from "@/lib/leads/find-more-leads";
import type { WeeklyHours } from "@/lib/leads/opening-hours";

// Everything here crosses from server to client components, so it is plain
// data: days are "YYYY-MM-DD" strings, timestamps are full ISO strings.

export type {
  BacklogReason,
  FindMoreLeadsResult,
  LeadScore,
  PlanHorizon,
  PlanRules,
  PlanShift,
  PlanTotals,
  ProductCategory,
  RepCurvePoint,
  RouteTotals,
  WeeklyHours,
};

/** A calendar day as "YYYY-MM-DD". */
export type Day = string;

export type VisitStatus = "PLANNED" | "VISITED" | "SKIPPED" | "NOT_INTERESTED";

export type LatLngPoint = { lat: number; lng: number };

/** A lead with its score and its position relative to the office. */
export type LeadView = {
  id: string;
  name: string;
  categories: ProductCategory[];
  address: string | null;
  lat: number;
  lng: number;
  phone: string | null;
  website: string | null;
  mapsUrl: string | null;
  rating: number | null;
  reviewCount: number;
  /** Null when the hours are unknown. A null weekday means closed that day. */
  openingHours: WeeklyHours | null;
  score: LeadScore;
  /** Straight line from the office, in km. */
  distanceKm: number;
  /** Km east of the office. Negative means west. */
  eastKm: number;
  /** Km north of the office. Negative means south. */
  northKm: number;
  /** |eastKm| + |northKm|: the distance the planner drives. */
  gridKm: number;
  /** Full ISO timestamp. */
  createdAt: string;
};

/** One stop for a lead on some plan. */
export type LeadVisit = {
  planId: string;
  planName: string;
  repId: string;
  repName: string;
  date: Day;
  /** 24-hour "HH:MM". */
  start: string;
  status: VisitStatus;
};

export type LeadDetail = LeadView & {
  /** Every stop for this lead across plans, earliest first. */
  visits: LeadVisit[];
};

export type LeadSummary = {
  total: number;
  high: number;
  medium: number;
  low: number;
  withPhone: number;
  withHours: number;
};

export type LeadSearchStatus = {
  /** Leads that can be added from stored places without calling Google. */
  readyWithoutSearching: number;
  /** Searches that have not been run yet. */
  openSearches: number;
};

export type RepView = {
  id: string;
  name: string;
  phone: string | null;
  /** Light-theme hex from `REP_COLORS`. */
  color: string;
  active: boolean;
  /** Full ISO timestamp. */
  createdAt: string;
  /** Stops still PLANNED across all plans. */
  plannedVisits: number;
  /** Stops marked VISITED across all plans. */
  doneVisits: number;
};

export type RepInput = { name: string; phone?: string | null; color: string };

/** The rep fields a plan shows. A deleted rep comes back as "Removed rep". */
export type PlanRep = { id: string; name: string; color: string; active: boolean };

/** Stops counted by status. */
export type PlanProgress = { planned: number; visited: number; skipped: number; notInterested: number };

export type PlanSummary = {
  id: string;
  name: string;
  /** First day of the horizon. */
  startDate: Day;
  /** Last working day of the plan. */
  endDate: Day;
  horizon: PlanHorizon;
  repCount: number;
  /** In the order the plan stores them. */
  reps: PlanRep[];
  /** Working days in the plan. */
  dayCount: number;
  totals: PlanTotals;
  backlogCount: number;
  progress: PlanProgress;
  /** Full ISO timestamp. */
  createdAt: string;
};

export type StopView = {
  leadId: string;
  /** Position in the day, from 1. */
  order: number;
  arrive: string;
  start: string;
  finish: string;
  waitMinutes: number;
  /** Km from the previous stop, or from the office for the first stop. */
  legKm: number;
  points: number;
  status: VisitStatus;
  note: string | null;
};

export type RouteDayView = {
  id: string;
  repId: string;
  date: Day;
  stops: StopView[];
  totals: RouteTotals;
};

/** The lead fields a plan screen needs for a stop or a backlog row. */
export type PlanLead = {
  id: string;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  phone: string | null;
  mapsUrl: string | null;
  categories: ProductCategory[];
  score: LeadScore;
  openingHours: WeeklyHours | null;
};

export type PlanBacklogItem = { leadId: string; reason: BacklogReason };

export type RepTotals = {
  repId: string;
  visits: number;
  points: number;
  km: number;
  /** Visits to leads in the HIGH band. */
  highVisits: number;
  /** Days with at least one stop. */
  daysWorked: number;
};

export type OfficeView = { name: string; lat: number; lng: number };

export type PlanView = PlanSummary & {
  rules: PlanRules;
  /** The shift the rules match, or null when they match neither preset. */
  shift: PlanShift | null;
  office: OfficeView;
  /** Working dates in order. */
  days: Day[];
  /** One per rep per working day, by date then rep order. Empty days are included. */
  routeDays: RouteDayView[];
  /** Every lead in a stop or in the backlog, by id. */
  leads: Record<string, PlanLead>;
  backlog: PlanBacklogItem[];
  /** One per rep, in the order of `reps`. */
  repTotals: RepTotals[];
};

export type CreatePlanInput = {
  name?: string;
  startDate: Day;
  horizon: PlanHorizon;
  repIds: string[];
  shift: PlanShift;
};

export type SetStopStatusInput = {
  routeDayId: string;
  leadId: string;
  status: VisitStatus;
  note?: string | null;
};

export type StopStatusResult = {
  planId: string;
  routeDayId: string;
  leadId: string;
  status: VisitStatus;
  note: string | null;
};

export type ReplanResult = {
  /** Open visits that changed rep or day. */
  moved: number;
  /** Leads that had no open visit before and have one now. */
  added: number;
};

export type RoadPath = {
  /** Office, stops in order, office. Empty when the day has no stops. */
  points: LatLngPoint[];
  /** "road" follows streets. "straight" joins the stops with straight lines. */
  source: "road" | "straight";
};

export type OverviewStop = {
  leadId: string;
  leadName: string;
  /** 24-hour "HH:MM". */
  start: string;
  status: VisitStatus;
};

export type OverviewRoute = {
  routeDayId: string;
  rep: PlanRep;
  date: Day;
  stops: OverviewStop[];
  totals: RouteTotals;
};

export type OverviewView = {
  /** Today at the office, which decides "today's route". */
  today: Day;
  leads: LeadSummary;
  repCount: number;
  activeRepCount: number;
  /** The plan that covers today, or else the newest plan. Null when there are no plans. */
  plan: PlanSummary | null;
  /** Today's route per rep for that plan. Reps with no stops today are included. */
  todayRoutes: OverviewRoute[];
  /** The next working day with visits, set only when today has no stops. */
  nextDay: { date: Day; routes: OverviewRoute[] } | null;
};

/** An open promise to go back to a lead on a later day. */
export type FollowUpView = {
  id: string;
  leadId: string;
  leadName: string;
  address: string | null;
  phone: string | null;
  rep: PlanRep;
  dueDate: Day;
  note: string | null;
};

export type SetFollowUpInput = { leadId: string; repId: string; dueDate: Day; note?: string | null };
