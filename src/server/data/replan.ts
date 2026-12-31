import type { RouteDay, RouteStop } from "@prisma/client";

import {
  buildPlan,
  type BacklogEntry,
  type BacklogReason,
  type EngineLead,
  type PlanRules,
  type RouteTotals,
} from "@/lib/engine";
import type { LatLng } from "@/lib/geo";

import { toDay } from "../dates";
import type { Day, VisitStatus } from "../types";

/** The route day fields a replan reads. */
export type StoredDay = Pick<RouteDay, "id" | "repId" | "date" | "stops" | "totals">;

export type ReplanSplit = {
  /** Days from today on that no rep has started. These are rebuilt from scratch. */
  openDays: StoredDay[];
  /** Past days, and days from today on with a done stop. These stay exactly as they are. */
  keptDays: StoredDay[];
  /** Leads that must not get another visit on this plan. */
  closedLeadIds: Set<string>;
  /** Lead id to "rep|day" for every stop on an open day, as it was before the replan. */
  openSlots: Map<string, string>;
};

export type RebuiltDay = { id: string; stops: RouteStop[]; totals: RouteTotals };

export type RemainingPlan = {
  /** Every open day, with its new stops and totals. */
  days: RebuiltDay[];
  backlog: BacklogEntry[];
  moved: number;
  added: number;
};

// A visit that happened, or a firm no. Neither is ever planned again on this plan.
const DONE_STATUSES: readonly VisitStatus[] = ["VISITED", "NOT_INTERESTED"];
const DEFAULT_TIME_BUDGET_MS = 2500;
const MIN_TIME_BUDGET_MS = 400;
// When a lead was left out of several runs, show the reason nearest to "it would have fitted".
const REASON_RANK: Record<BacklogReason, number> = { HORIZON_FULL: 0, HOURS_DO_NOT_FIT: 1, TOO_FAR: 2 };

const isDone = (stop: RouteStop) => DONE_STATUSES.includes(stop.status);
const slotKey = (repId: string, date: Date) => `${repId}|${toDay(date)}`;

/**
 * Sort a plan's route days into what a replan keeps and what it rebuilds.
 *
 * A day is kept untouched when it is before today, or when the rep has
 * already been to one of its stops: a rep who is two visits into the day
 * keeps the rest of that day as planned. Every other day is rebuilt.
 *
 * On a kept day, a VISITED, NOT_INTERESTED or PLANNED stop closes its lead to
 * the rest of the plan. A SKIPPED stop stays as a record and its lead is
 * planned again. Every stop on a rebuilt day is reopened.
 *
 * @param today - Today at the office, "YYYY-MM-DD"
 */
export function splitForReplan(routeDays: StoredDay[], today: Day): ReplanSplit {
  const split: ReplanSplit = { openDays: [], keptDays: [], closedLeadIds: new Set(), openSlots: new Map() };
  for (const day of routeDays) {
    const isKept = toDay(day.date) < today || day.stops.some(isDone);
    (isKept ? split.keptDays : split.openDays).push(day);
    for (const stop of day.stops) {
      if (!isKept) split.openSlots.set(stop.leadId, slotKey(day.repId, day.date));
      else if (stop.status !== "SKIPPED") split.closedLeadIds.add(stop.leadId);
    }
  }
  return split;
}

type DayGroup = { repIds: string[]; dates: Date[]; days: StoredDay[] };

/**
 * Open days grouped by which reps are free on them. The engine plans a full
 * grid of reps by dates, so today (where one rep may have started and another
 * not) is planned apart from the days nobody has started.
 */
function groupOpenDays(openDays: StoredDay[], activeRepIds: string[]): DayGroup[] {
  const byDate = new Map<Day, StoredDay[]>();
  for (const day of openDays) {
    if (!activeRepIds.includes(day.repId)) continue;
    byDate.set(toDay(day.date), [...(byDate.get(toDay(day.date)) ?? []), day]);
  }
  const groups = new Map<string, DayGroup>();
  for (const date of [...byDate.keys()].sort()) {
    const days = byDate.get(date) as StoredDay[];
    const repIds = activeRepIds.filter((repId) => days.some((day) => day.repId === repId));
    const signature = repIds.join(",");
    const group = groups.get(signature) ?? { repIds, dates: [], days: [] };
    group.dates.push(days[0].date);
    group.days.push(...days);
    groups.set(signature, group);
  }
  return [...groups.values()];
}

function emptyTotals(rules: PlanRules): RouteTotals {
  return { visits: 0, points: 0, km: 0, driveMinutes: 0, waitMinutes: 0, returnTime: rules.shiftStart };
}

function mergeBacklog(into: Map<string, BacklogReason>, entries: BacklogEntry[]): void {
  for (const { leadId, reason } of entries) {
    const known = into.get(leadId);
    if (known === undefined || REASON_RANK[reason] < REASON_RANK[known]) into.set(leadId, reason);
  }
}

/**
 * Plan the rest of a plan with the engine.
 *
 * @param input.leads - Every stored lead. Closed leads are taken out here.
 * @param input.activeRepIds - The plan's reps who can still take visits, in plan order
 * @param input.existingBacklog - The plan's backlog, kept when there is no open day left to rebuild
 * @param input.build - The planning engine, replaceable in tests
 * @returns New stops and totals for every open day, the new backlog,
 *   and how many open visits moved or were added
 */
export function planRemaining(input: {
  split: ReplanSplit;
  leads: EngineLead[];
  activeRepIds: string[];
  office: LatLng;
  rules: PlanRules;
  existingBacklog: BacklogEntry[];
  build?: typeof buildPlan;
  timeBudgetMs?: number;
}): RemainingPlan {
  const { split, office, rules, build = buildPlan, timeBudgetMs = DEFAULT_TIME_BUDGET_MS } = input;
  const groups = groupOpenDays(split.openDays, input.activeRepIds);
  const openRepDays = groups.reduce((sum, group) => sum + group.days.length, 0);

  const rebuilt = new Map<string, RebuiltDay>();
  // Open days of reps who left the plan are emptied unless a run below fills them.
  for (const day of split.openDays) rebuilt.set(day.id, { id: day.id, stops: [], totals: emptyTotals(rules) });

  let pool = input.leads.filter((lead) => !split.closedLeadIds.has(lead.id));
  const placements = new Map<string, string>();
  const leftOut = new Map<string, BacklogReason>();
  for (const group of groups) {
    const share = group.days.length / openRepDays;
    const result = build({
      leads: pool,
      reps: group.repIds.map((id) => ({ id })),
      dates: group.dates,
      office,
      rules,
      timeBudgetMs: Math.max(MIN_TIME_BUDGET_MS, Math.round(timeBudgetMs * share)),
    });
    for (const routeDay of result.routeDays) {
      const key = slotKey(routeDay.repId, routeDay.date);
      const stored = group.days.find((day) => slotKey(day.repId, day.date) === key) as StoredDay;
      const stops = routeDay.stops.map((stop) => ({ ...stop, status: "PLANNED" as const, note: null, sale: null }));
      rebuilt.set(stored.id, { id: stored.id, stops, totals: routeDay.totals });
      for (const stop of stops) placements.set(stop.leadId, key);
    }
    mergeBacklog(leftOut, result.backlog);
    pool = pool.filter((lead) => !placements.has(lead.id));
  }

  if (groups.length === 0) {
    // No open day has an active rep, so the reopened stops join the backlog the plan already had.
    mergeBacklog(leftOut, input.existingBacklog.filter((entry) => !split.closedLeadIds.has(entry.leadId)));
    mergeBacklog(leftOut, [...split.openSlots.keys()].map((leadId) => ({ leadId, reason: "HORIZON_FULL" as const })));
  }

  const backlog = [...leftOut]
    .filter(([leadId]) => !placements.has(leadId))
    .map(([leadId, reason]) => ({ leadId, reason }));
  const placed = [...placements];
  return {
    days: [...rebuilt.values()],
    backlog,
    moved: placed.filter(([leadId, slot]) => split.openSlots.has(leadId) && split.openSlots.get(leadId) !== slot).length,
    added: placed.filter(([leadId]) => !split.openSlots.has(leadId)).length,
  };
}
