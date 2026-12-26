import { expect } from "vitest";
import { offsetKm, type LatLng } from "@/lib/geo";
import { weekdayKey } from "../calendar";
import { mulberry32 } from "../random";
import { scoreLead } from "../scoring";
import { toMinutes } from "../time";
import type { EngineLead, PlanInput, PlanResult, RouteDayResult } from "../types";

/** On the equator, so a degree is the same number of km east as the config constants say. */
export const TEST_OFFICE: LatLng = { lat: 0, lng: 0 };
const KM_PER_DEGREE_LAT = 110.574;
const KM_PER_DEGREE_LNG = 111.32;
const KM_TOLERANCE = 0.011;

export const OPEN_ALL_WEEK = hoursEveryDay("00:00", "23:59");

export function hoursEveryDay(opens: string, closes: string): NonNullable<EngineLead["openingHours"]> {
  const day = { opens, closes };
  return { mon: day, tue: day, wed: day, thu: day, fri: day, sat: day, sun: day };
}

/** A lead placed by km east and north of the test office. Scores MEDIUM unless overridden. */
export function leadAt(id: string, eastKm: number, northKm: number, overrides: Partial<EngineLead> = {}): EngineLead {
  return {
    id,
    name: `Lead ${id}`,
    lat: northKm / KM_PER_DEGREE_LAT,
    lng: eastKm / KM_PER_DEGREE_LNG,
    categories: ["PACKAGING"],
    reviewCount: 0,
    rating: null,
    phone: "01-5550100",
    openingHours: null,
    ...overrides,
  };
}

/** Repeatable leads scattered up to 3.5 km from the office, with mixed scores and hours. */
export function syntheticLeads(count: number, seed: number): EngineLead[] {
  const rng = mulberry32(seed);
  const hourChoices = [null, OPEN_ALL_WEEK, hoursEveryDay("10:00", "18:00"), hoursEveryDay("09:00", "11:00"), closedOn("wed")];
  return Array.from({ length: count }, (_, index) => {
    const categories: EngineLead["categories"] = rng() < 0.6 ? ["PACKAGING"] : rng() < 0.5 ? ["CLEANING", "PACKAGING"] : ["PANTRY"];
    return leadAt(`lead-${index}`, (rng() - 0.5) * 7, (rng() - 0.5) * 7, {
      categories,
      reviewCount: Math.floor(rng() * 30),
      rating: 3 + rng() * 2,
      phone: rng() < 0.8 ? "01-5550100" : null,
      openingHours: hourChoices[Math.floor(rng() * hourChoices.length)],
    });
  });
}

function closedOn(day: "wed"): NonNullable<EngineLead["openingHours"]> {
  return { ...hoursEveryDay("08:00", "20:00"), [day]: null };
}

/**
 * Check a plan against the rules from first principles, without the engine's
 * own timing code: one route day per rep and date, no lead twice, travel
 * times, opening hours, shift end, max stops, and totals that add up.
 */
export function assertPlanIsValid(plan: PlanResult, input: PlanInput): void {
  expect(plan.routeDays).toHaveLength(input.reps.length * input.dates.length);
  const leadsById = new Map(input.leads.map((lead) => [lead.id, lead]));
  const visited = plan.routeDays.flatMap((day) => day.stops.map((stop) => stop.leadId));
  expect(new Set(visited).size).toBe(visited.length);
  const backlogIds = plan.backlog.map((entry) => entry.leadId);
  expect(new Set([...visited, ...backlogIds]).size).toBe(visited.length + backlogIds.length);
  for (const day of plan.routeDays) assertDayIsValid(day, input, leadsById);
  for (const lead of input.leads) {
    const isAccountedFor = visited.includes(lead.id) || backlogIds.includes(lead.id);
    expect(isAccountedFor, lead.id).toBe(scoreLead(lead).band !== "LOW");
  }
  expect(plan.totals.visits).toBe(visited.length);
  expect(plan.totals.points).toBe(plan.routeDays.reduce((sum, day) => sum + day.totals.points, 0));
  expect(plan.totals.points).toBeLessThanOrEqual(plan.totals.ceilingPoints);
}

function assertDayIsValid(day: RouteDayResult, input: PlanInput, leadsById: Map<string, EngineLead>): void {
  const { rules, office } = input;
  expect(day.stops.length).toBeLessThanOrEqual(rules.maxStopsPerDay);
  let clock = toMinutes(rules.shiftStart);
  let spot = { eastKm: 0, northKm: 0 };
  let km = 0;
  day.stops.forEach((stop, index) => {
    const lead = leadsById.get(stop.leadId) as EngineLead;
    const next = offsetKm(office, lead);
    const legKm = Math.abs(next.eastKm - spot.eastKm) + Math.abs(next.northKm - spot.northKm);
    const hours = lead.openingHours === null ? OPEN_ALL_WEEK[weekdayKey(day.date)] : lead.openingHours[weekdayKey(day.date)];
    expect(hours, `${lead.id} is closed on ${day.date.toISOString()}`).not.toBeNull();
    const opens = toMinutes((hours as { opens: string }).opens);
    const closes = toMinutes((hours as { closes: string }).closes);
    expect(stop.order).toBe(index + 1);
    expect(stop.legKm).toBeCloseTo(legKm, 1);
    expect(toMinutes(stop.arrive)).toBeGreaterThanOrEqual(clock + legKm * rules.minutesPerKm - 1e-6);
    expect(toMinutes(stop.start)).toBe(Math.max(toMinutes(stop.arrive), opens));
    expect(stop.waitMinutes).toBe(toMinutes(stop.start) - toMinutes(stop.arrive));
    expect(toMinutes(stop.finish)).toBe(toMinutes(stop.start) + rules.visitMinutes);
    expect(toMinutes(stop.finish)).toBeLessThanOrEqual(Math.min(closes, toMinutes(rules.shiftEnd)));
    expect(stop.points).toBe(scoreLead(lead).points);
    clock = toMinutes(stop.finish);
    spot = next;
    km += legKm;
  });
  const homeKm = Math.abs(spot.eastKm) + Math.abs(spot.northKm);
  expect(toMinutes(day.totals.returnTime)).toBeGreaterThanOrEqual(clock + homeKm * rules.minutesPerKm - 1e-6);
  expect(toMinutes(day.totals.returnTime)).toBeLessThanOrEqual(toMinutes(rules.shiftEnd));
  expect(day.totals.visits).toBe(day.stops.length);
  expect(Math.abs(day.totals.km - (day.stops.length === 0 ? 0 : km + homeKm))).toBeLessThan(KM_TOLERANCE);
}
