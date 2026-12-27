import { LEAD_SEARCH_RADIUS_KM, MORNING_PLAN_RULES, SAMPLE_OFFICE } from "@/lib/config";
import { bestOrder, createRouteContext, timeRoute, withScore } from "@/lib/engine";
import type { Band, EngineLead, ProductCategory } from "@/lib/engine/types";
import { mulberry32 } from "@/lib/engine/random";
import { offsetKm, pointAtOffsetKm } from "@/lib/geo";
import type { WeeklyHours } from "@/lib/leads/opening-hours";

/*
 * The landing page's example morning. The businesses are made up (described by trade, never
 * named), but their scores, the visiting order and every clock time come from the real engine,
 * so the page shows exactly what Rounds would print for them.
 */

/** A Monday. Opening hours are read for its weekday. */
const SAMPLE_DATE = new Date(Date.UTC(2027, 0, 4));
const BACKGROUND_SEED = 20270104;
const BACKGROUND_COUNT = 72;
// The share of each band among the 400 Kathmandu leads the scoring was tuned on (see engine/scoring.ts).
const HIGH_SHARE = 0.16;
const MEDIUM_SHARE = 0.42;

function weekdays(opens: string, closes: string): WeeklyHours {
  const day = { opens, closes };
  return { mon: day, tue: day, wed: day, thu: day, fri: day, sat: day, sun: null };
}

type SampleSpec = {
  id: string;
  trade: string;
  categories: ProductCategory[];
  eastKm: number;
  northKm: number;
  reviewCount: number;
  rating: number | null;
  phone: boolean;
  hours: WeeklyHours | null;
};

const SAMPLE_LEADS: SampleSpec[] = [
  { id: "a", trade: "Packaging supplier", categories: ["PACKAGING"], eastKm: 0.8, northKm: 0.6, reviewCount: 5, rating: 4.2, phone: true, hours: weekdays("09:00", "18:00") },
  { id: "b", trade: "Cleaning products wholesaler", categories: ["CLEANING"], eastKm: 1.6, northKm: 1.4, reviewCount: 22, rating: 4.5, phone: true, hours: weekdays("09:40", "18:00") },
  { id: "c", trade: "Plastic bag wholesaler", categories: ["PACKAGING"], eastKm: 2.2, northKm: 0.2, reviewCount: 1, rating: null, phone: false, hours: null },
  { id: "d", trade: "FMCG distributor", categories: ["PANTRY"], eastKm: 1.4, northKm: -0.9, reviewCount: 8, rating: 3.9, phone: true, hours: weekdays("09:30", "19:00") },
  { id: "e", trade: "Packaging and cleaning supplier", categories: ["PACKAGING", "CLEANING"], eastKm: 0.3, northKm: -1.3, reviewCount: 3, rating: 4.0, phone: true, hours: weekdays("10:00", "17:00") },
];

export type Offset = { eastKm: number; northKm: number };

export type SampleStop = Offset & {
  id: string;
  order: number;
  trade: string;
  arrive: string;
  start: string;
  finish: string;
  waitMinutes: number;
  legKm: number;
  points: number;
  band: Band;
  reasons: string[];
  parts: { productFit: number; demand: number; contact: number };
  hoursKnown: boolean;
};

export type SampleDay = {
  dateLabel: string;
  shiftStart: string;
  shiftEnd: string;
  visitMinutes: number;
  minutesPerKm: number;
  maxStops: number;
  radiusKm: number;
  stops: SampleStop[];
  totals: { visits: number; points: number; km: number; driveMinutes: number; waitMinutes: number; returnTime: string };
  background: (Offset & { band: Band })[];
};

function toEngineLead(spec: SampleSpec): EngineLead {
  const point = pointAtOffsetKm(SAMPLE_OFFICE, spec);
  return {
    id: spec.id,
    name: spec.trade,
    lat: point.lat,
    lng: point.lng,
    categories: spec.categories,
    reviewCount: spec.reviewCount,
    rating: spec.rating,
    phone: spec.phone ? "+977 1 0000000" : null,
    openingHours: spec.hours,
  };
}

/** Other leads around the office, scattered with a fixed seed so every render matches. */
function backgroundLeads(): SampleDay["background"] {
  const random = mulberry32(BACKGROUND_SEED);
  const leads: SampleDay["background"] = [];
  while (leads.length < BACKGROUND_COUNT) {
    // Squaring the radius roll packs leads toward the office, as trading streets do.
    const distance = LEAD_SEARCH_RADIUS_KM * Math.sqrt(random()) * (0.35 + 0.65 * random());
    const angle = random() * Math.PI * 2;
    const roll = random();
    leads.push({
      eastKm: Math.cos(angle) * distance,
      northKm: Math.sin(angle) * distance,
      band: roll < HIGH_SHARE ? "HIGH" : roll < HIGH_SHARE + MEDIUM_SHARE ? "MEDIUM" : "LOW",
    });
  }
  return leads;
}

/**
 * Builds the example morning with the planner's own scoring, ordering and timing.
 *
 * @throws Error when the engine cannot fit the sample, so a rules change cannot ship a wrong page
 */
export function buildSampleDay(): SampleDay {
  const leads = SAMPLE_LEADS.map((spec) => withScore(toEngineLead(spec)));
  const ctx = createRouteContext({ leads, office: SAMPLE_OFFICE, rules: MORNING_PLAN_RULES });
  const ordered = bestOrder(leads, SAMPLE_DATE, ctx);
  const route = ordered ? timeRoute(ordered, SAMPLE_DATE, ctx) : null;
  if (!ordered || !route) throw new Error("The landing page's sample morning no longer fits the morning rules.");

  const specById = new Map(SAMPLE_LEADS.map((spec) => [spec.id, spec]));
  const stops = route.stops.map((stop, index): SampleStop => {
    const lead = ordered[index];
    const spec = specById.get(lead.id)!;
    return {
      ...offsetKm(SAMPLE_OFFICE, lead),
      id: lead.id,
      order: stop.order,
      trade: spec.trade,
      arrive: stop.arrive,
      start: stop.start,
      finish: stop.finish,
      waitMinutes: stop.waitMinutes,
      legKm: stop.legKm,
      points: stop.points,
      band: lead.score.band,
      reasons: lead.score.reasons,
      parts: lead.score.parts,
      hoursKnown: spec.hours !== null,
    };
  });

  return {
    dateLabel: "Monday",
    shiftStart: MORNING_PLAN_RULES.shiftStart,
    shiftEnd: MORNING_PLAN_RULES.shiftEnd,
    visitMinutes: MORNING_PLAN_RULES.visitMinutes,
    minutesPerKm: MORNING_PLAN_RULES.minutesPerKm,
    maxStops: MORNING_PLAN_RULES.maxStopsPerDay,
    radiusKm: LEAD_SEARCH_RADIUS_KM,
    stops,
    totals: route.totals,
    background: backgroundLeads(),
  };
}
