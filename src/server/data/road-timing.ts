import type { RouteStop } from "@prisma/client";

import { readTravelMode } from "@/lib/config";
import { db } from "@/lib/db";
import { routeOnMeasuredTravel, scoreLead, type ScoredLead } from "@/lib/engine";

import { isObjectId } from "../dates";
import { roundKm, toEngineLead } from "./mappers";
import { osrmTableRouter, type TableRouter } from "./road-path";

/** Days asked about at once while a new plan is timed, so the free directions server is not flooded. */
const PARALLEL_DAYS = 4;
/** How long a new plan waits for its days to be timed. Days left over are timed when first opened. */
const PLAN_TIMING_BUDGET_MS = 12_000;

/**
 * Puts one day's stops in the best order for real travel, by road for riders and on foot for
 * walkers, and sets the clock times from that travel. The planner chose the day's stops with a
 * straight-line estimate, which cannot see one-way streets, lanes closed to traffic or rivers; this
 * fixes the order and times without changing which leads are visited.
 *
 * A day is timed once. A day a rep has started is left as it is, so the order never changes under
 * them. When the directions service fails, nothing is saved and the next request tries again.
 *
 * @param workspaceId - The caller's team. A day of another team reads as missing.
 * @param router - The travel-table service, replaceable in tests. Defaults to the plan's way of travel.
 * @returns The day's plan id when the day was timed now, else null
 */
export async function timeDayOnRoads(workspaceId: string, routeDayId: string, router?: TableRouter): Promise<string | null> {
  if (!isObjectId(routeDayId)) return null;
  const day = await db.routeDay.findFirst({
    where: { id: routeDayId, workspaceId },
    include: { plan: { select: { office: true, rules: true, travelMode: true } } },
  });
  if (!day || day.roadTimed || day.stops.length === 0) return null;
  if (day.stops.some((stop) => stop.status !== "PLANNED")) return null;

  const stops = [...day.stops].sort((a, b) => a.order - b.order);
  const stored = await db.lead.findMany({ where: { workspaceId, id: { in: stops.map((stop) => stop.leadId) } } });
  const byId = new Map(stored.map((lead) => [lead.id, lead]));
  // A lead deleted since planning cannot be measured; the day keeps its estimate.
  if (byId.size !== stops.length) return null;
  const leads: ScoredLead[] = stops.map((stop) => {
    const scored = scoreLead(toEngineLead(byId.get(stop.leadId)!));
    // Points stay as planned, so the plan's totals do not shift when the order does.
    return { ...toEngineLead(byId.get(stop.leadId)!), score: { ...scored, points: stop.points } };
  });

  const office = { lat: day.plan.office.lat, lng: day.plan.office.lng };
  const measure = router ?? osrmTableRouter(readTravelMode(day.plan.travelMode));
  const travel = await measure([office, ...leads.map(({ lat, lng }) => ({ lat, lng }))]);
  const timed = routeOnMeasuredTravel({ leads, date: day.date, office, rules: day.plan.rules, travel });

  // Real travel can be too slow for the day the estimate planned. The order and times then stay as
  // planned, and the day is marked so it is not measured again on every view.
  const data = timed
    ? {
        stops: timed.stops.map((stop): RouteStop => ({ ...stop, status: "PLANNED", note: notesById(stops).get(stop.leadId) ?? null, sale: null })),
        totals: timed.totals,
        roadPath: [],
        roadTimed: true,
      }
    : { roadTimed: true };
  // Another request may have timed the day meanwhile; only the first write counts.
  const { count } = await db.routeDay.updateMany({ where: { id: routeDayId, roadTimed: { not: true } }, data });
  if (count === 0) return null;
  if (timed) await syncPlanKm(day.planId);
  return day.planId;
}

const notesById = (stops: RouteStop[]) => new Map(stops.map((stop) => [stop.leadId, stop.note ?? null]));

/** The plan's km is the sum of its days, so it follows a day timed on real travel. */
async function syncPlanKm(planId: string): Promise<void> {
  const plan = await db.plan.findUnique({ where: { id: planId }, select: { totals: true, routeDays: { select: { totals: true } } } });
  if (!plan) return;
  const km = roundKm(plan.routeDays.reduce((total, day) => total + day.totals.km, 0));
  await db.plan.update({ where: { id: planId }, data: { totals: { ...plan.totals, km } } });
}

/**
 * Times every day of a new plan on real travel, a few at a time, within a time budget. A day that
 * fails or is not reached keeps its estimate and is timed when it is first opened.
 *
 * @returns How many days were timed
 */
export async function timePlanOnRoads(workspaceId: string, planId: string, router?: TableRouter): Promise<number> {
  const days = await db.routeDay.findMany({ where: { planId, workspaceId }, select: { id: true, date: true } });
  // Earliest days first: they are the ones reps open soonest.
  const queue = days.sort((a, b) => a.date.getTime() - b.date.getTime()).map((day) => day.id);
  const deadline = Date.now() + PLAN_TIMING_BUDGET_MS;
  let timed = 0;
  const worker = async () => {
    while (queue.length > 0 && Date.now() < deadline) {
      const id = queue.shift()!;
      try {
        if (await timeDayOnRoads(workspaceId, id, router)) timed += 1;
      } catch (error) {
        console.warn(`Route day ${id} keeps its estimated times for now:`, error);
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_DAYS }, worker));
  return timed;
}
