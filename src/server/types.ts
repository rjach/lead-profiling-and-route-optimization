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
import type { OfficeType } from "@/lib/leads/catalog";
import type { FindMoreLeadsResult } from "@/lib/leads/find-more-leads";
import type { ProfileSuggestion } from "@/lib/leads/office-profile";
import type { PlaceDetail } from "@/lib/leads/office-places";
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

/** How far a visit got toward a sale. Only a VISITED stop has one. */
export type SaleOutcome = "INTERESTED" | "SAMPLE_LEFT" | "ORDER_PLACED";

/** What a rep recorded after a visit. */
export type SaleView = {
  outcome: SaleOutcome;
  /** In the office's currency. Only an ORDER_PLACED sale has one, and even then it may be unknown. */
  orderValue: number | null;
  contactName: string | null;
  /** Full ISO timestamp. */
  recordedAt: string;
};

/** What a rep sends to record a sale. The server stamps the time. */
export type SaleInput = { outcome: SaleOutcome; orderValue?: number | null; contactName?: string | null };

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
  sale: SaleView | null;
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
  /** Stops marked SKIPPED or NOT_INTERESTED across all plans. */
  closedVisits: number;
  /** The login the rep uses on their phone, or null when they have no app access. */
  account: RepAccount | null;
  /** The last day the rep went out with the app tracking them, or null when they never have. */
  lastJourney: RepJourneySummary | null;
};

/** One day on the road, as the admin checks on a rep. Full ISO timestamps. */
export type RepJourneySummary = {
  startedAt: string;
  /** When the phone last reported where the rep was. */
  lastSeenAt: string;
  /** Null while the rep is still out. */
  endedAt: string | null;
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
  /** How the reps get between stops. Sets the pace, the stop order and the directions. */
  travelMode: TravelMode;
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
  /** Null until the rep records how a visit went, and on every stop that is not VISITED. */
  sale: SaleView | null;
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

/**
 * What the team sells and which business types it looks for. Ids are from `src/lib/leads/catalog.ts`;
 * a product line the admin typed has an id like "CUSTOM:school bags".
 */
export type OfficeProfileView = { officeTypes: OfficeType[]; categories: string[]; targets: string[] };

/** Everything the Office settings save: the pin, how far to search, and what to search for. */
export type OfficeSettingsView = { office: OfficeView; radiusKm: number; profile: OfficeProfileView };

/** The place the admin picked, with a guess at what it does. */
export type OfficePlaceView = Omit<PlaceDetail, "reviewText"> & { suggestion: ProfileSuggestion };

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
  /** Working days of a CUSTOM plan, from 1 to 30. Left out or null for the fixed lengths. */
  dayCount?: number | null;
  repIds: string[];
  shift: PlanShift;
  /** How the reps get between stops. Left out: riding. */
  travelMode?: TravelMode;
};

export type SetStopStatusInput = {
  routeDayId: string;
  leadId: string;
  status: VisitStatus;
  note?: string | null;
  /** Leaving it out keeps the sale already there; null clears it. Dropped when status is not VISITED. */
  sale?: SaleInput | null;
};

export type StopStatusResult = {
  planId: string;
  routeDayId: string;
  leadId: string;
  status: VisitStatus;
  note: string | null;
  sale: SaleView | null;
  /** True when this change recorded the last open stop of the rep's day. */
  dayComplete: boolean;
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
  /** The team's office. Null on a new team, which is shown how to get started instead. */
  office: OfficeView | null;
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

/** One message in a person's inbox. */
/** Where a team invite stands. */
export type InviteStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED";

/** An invite the admin is waiting on, shown above the reps. */
export type PendingInviteView = {
  id: string;
  email: string;
  /** The invited account's own name. */
  name: string;
  /** Full ISO timestamp. */
  createdAt: string;
};

export type NotificationView = {
  id: string;
  title: string;
  body: string;
  /** The app page it is about. */
  url: string | null;
  /** Set on a team invite. Accept and Decline show while it is PENDING. */
  invite: { id: string; status: InviteStatus; teamName: string } | null;
  read: boolean;
  /** Full ISO timestamp. */
  createdAt: string;
};

/** Whether a rep has Rounds open, as the Reps screen shows it. */
export type RepPresence = {
  /** True while their app has checked in within the last minute and a half. */
  online: boolean;
  /** Full ISO timestamp of the last time they had Rounds open, or null when they never have. */
  lastActiveAt: string | null;
};

/** Every rep's presence, read fresh on each request, never cached. */
export type TeamPresence = {
  /** The server's clock when this was read, so "5 min ago" renders the same on server and phone. */
  checkedAt: string;
  byRep: Record<string, RepPresence>;
};

/** The sign-in a rep uses, as the Reps screen shows it. */
export type RepAccount = {
  email: string;
  /** Full ISO timestamp, or null when they have never signed in. */
  lastSignInAt: string | null;
  /** How many times they have signed in. */
  signInCount: number;
  /** When the admin made the login. Full ISO timestamp. */
  createdAt: string;
};

/** A new rep with their own login, made by the admin in one step. */
export type NewRepInput = { name: string; phone?: string | null; email: string; password: string };

/** What the admin passes on to a new rep so they can sign in. */
export type NewRepLogin = { repId: string; name: string; email: string };

export type RepAccessInput = {
  repId: string;
  email: string;
  /** Required for a new login. Left out when linking an account that already exists. */
  password?: string;
};

/** What a new plan would do, worked out before it is saved. */
export type PlanForecast = {
  /** Working days in the plan. */
  dayCount: number;
  repCount: number;
  visits: number;
  points: number;
  km: number;
  /** HIGH and MEDIUM leads that are free to plan. */
  eligibleLeads: number;
  /** Share of those leads the plan visits, 0 to 100. */
  coveragePercent: number;
  /** Hours each rep is out, on average across the plan: driving, waiting and visiting. */
  hoursPerRep: number;
  /** The last working day that has a stop, when the plan visits every eligible lead. */
  finishesOn: Day | null;
  /** Working days the same team would need to visit every eligible lead at this pace. Null when no visit fits. */
  workingDaysToCoverAll: number | null;
  /** One per rep, in the order given. */
  perRep: { repId: string; visits: number; km: number; hours: number }[];
};


export type JourneyStatus = "ACTIVE" | "ENDED";

/** A rep's day on the road, started from where they were. */
export type JourneyView = {
  id: string;
  date: Day;
  /** ACTIVE stays set while the app is closed, so opening it again picks the journey back up. */
  status: JourneyStatus;
  /** Full ISO timestamps. */
  startedAt: string;
  endedAt: string | null;
  lastSeenAt: string;
  /** Where the phone last was. */
  lastPoint: LatLngPoint;
  /** The way travelled, one line per stretch between starts and resumes. Thinned for drawing. */
  trail: LatLngPoint[][];
};

/** How the rep gets between stops: it changes the directions and the times. */
export type TravelMode = "walk" | "drive";

/** A position from the phone, as sent while a journey is on. */
export type JourneyPointInput = { lat: number; lng: number; at: string };

/** The way from where the rep is through the stops still open, in plan order, and back to the office. */
export type JourneyPath = RoadPath & {
  /** One per open stop, in order: the drive to it from the point before. */
  legs: { leadId: string; km: number; minutes: number }[];
  /**
   * The way back to the office from the last open stop, or from the rep once every stop is done.
   * Null when the rep is already back at the office, or there is no day to follow.
   */
  home: { km: number; minutes: number } | null;
};

/** How far back a report looks, ending today at the office. */
export type ReportRange = "7" | "30" | "90" | "all";

/** One group in a report: a rep, a direction from the office, or a product line. */
export type ReportRow = {
  key: string;
  label: string;
  /** Visits planned on days that have already come. */
  planned: number;
  /** Visits that happened: VISITED or NOT_INTERESTED. */
  done: number;
  interested: number;
  samples: number;
  orders: number;
  /** Sum of the orders with a value. Orders without one count in `orders` only. */
  orderValue: number;
  /** orders / done, from 0 to 1. Null before any visit happened. */
  conversion: number | null;
  /** Km driven on days the rep went out. Null for groups that do not own whole days (areas, lines). */
  km: number | null;
};

export type ReportTotals = Omit<ReportRow, "key" | "label" | "km"> & {
  skipped: number;
  /** Visits still PLANNED on a day that has passed: nobody recorded them. */
  unrecorded: number;
  km: number;
  /** Km per order. Null without orders. */
  kmPerOrder: number | null;
};

export type ReportDayPoint = { date: Day; planned: number; done: number; orders: number };

export type ReportView = {
  range: ReportRange;
  /** First and last day covered. `from` is null for "all" with no visits. */
  from: Day | null;
  to: Day;
  currency: string;
  totals: ReportTotals;
  byRep: ReportRow[];
  byArea: ReportRow[];
  byLine: ReportRow[];
  /** One point per working day on a plan in the range, oldest first, days without stops included. */
  daily: ReportDayPoint[];
};
