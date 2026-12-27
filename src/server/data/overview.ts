import { db } from "@/lib/db";

import type { Day, OverviewRoute, OverviewView, PlanSummary, PlanView } from "../types";
import { loadLeadSummary } from "./leads";
import { loadPlan, loadPlanSummaries } from "./plans";
import { loadOffice } from "./workspaces";

/**
 * @param plans - Newest first
 * @returns The newest plan whose days include today, or else the newest plan
 */
export function pickCurrentPlan(plans: PlanSummary[], today: Day): PlanSummary | null {
  const coversToday = plans.find((plan) => plan.startDate <= today && today <= plan.endDate);
  return coversToday ?? plans[0] ?? null;
}

/** @returns One route per rep for that day, in the plan's rep order, reps without stops included */
export function routesOn(plan: PlanView, date: Day): OverviewRoute[] {
  const repsById = new Map(plan.reps.map((rep) => [rep.id, rep]));
  return plan.routeDays
    .filter((day) => day.date === date)
    .flatMap((day) => {
      const rep = repsById.get(day.repId);
      if (!rep) return [];
      const stops = day.stops.map((stop) => ({
        leadId: stop.leadId,
        leadName: plan.leads[stop.leadId]?.name ?? "Unknown lead",
        start: stop.start,
        status: stop.status,
      }));
      return [{ routeDayId: day.id, rep, date, stops, totals: day.totals }];
    });
}

/** @returns The first day after `today` on which any rep has a stop, or null */
export function nextDayWithStops(plan: PlanView, today: Day): Day | null {
  const hasStops = (date: Day) => plan.routeDays.some((day) => day.date === date && day.stops.length > 0);
  return plan.days.find((date) => date > today && hasStops(date)) ?? null;
}

/**
 * Everything the home screen shows.
 *
 * @param today - Today at the office, "YYYY-MM-DD"
 * @returns Lead and rep counts, the current plan, today's routes, and the
 *   next day's routes when today has no stops
 */
export async function loadOverview(workspaceId: string, today: Day): Promise<OverviewView> {
  const [leads, repCount, activeRepCount, plans, office] = await Promise.all([
    loadLeadSummary(workspaceId),
    db.salesRep.count({ where: { workspaceId } }),
    db.salesRep.count({ where: { workspaceId, active: true } }),
    loadPlanSummaries(workspaceId),
    loadOffice(workspaceId),
  ]);
  const summary = pickCurrentPlan(plans, today);
  const plan = summary ? await loadPlan(workspaceId, summary.id) : null;
  const overview: OverviewView = {
    today,
    office,
    leads,
    repCount,
    activeRepCount,
    plan: summary,
    todayRoutes: [],
    nextDay: null,
  };
  if (!plan) return overview;

  overview.todayRoutes = routesOn(plan, today);
  const todayHasStops = overview.todayRoutes.some((route) => route.stops.length > 0);
  const nextDate = todayHasStops ? null : nextDayWithStops(plan, today);
  if (nextDate) overview.nextDay = { date: nextDate, routes: routesOn(plan, nextDate) };
  return overview;
}
