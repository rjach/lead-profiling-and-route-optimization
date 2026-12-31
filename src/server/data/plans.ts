import type { Plan, RouteDay } from "@prisma/client";

import { planRulesFor } from "@/lib/config";
import { db } from "@/lib/db";
import { buildPlan, forecastPlan, repCountCurve, workingDays, type RepCurvePoint } from "@/lib/engine";

import { actsFor, NOT_YOUR_ROUTE, type Actor } from "../access";
import { isObjectId, officeToday, toDay } from "../dates";
import { fail, failFromZod, forbidden, ok, type ActionResult } from "../result";
import type { Day, PlanForecast, PlanSummary, PlanView, ReplanResult, StopStatusResult, VisitStatus } from "../types";
import { openFollowUpLeadIds } from "./follow-ups";
import { roundKm, toEngineLead, toPlanLead } from "./mappers";
import {
  defaultPlanName,
  parseCreatePlan,
  planNameSchema,
  nextSale,
  setStopStatusSchema,
  shiftOf,
  sumRepTotals,
  toPlanSummary,
  toRouteDayView,
  toSaleView,
} from "./plan-logic";
import { planRemaining, splitForReplan, type RebuiltDay } from "./replan";
import { timePlanOnRoads } from "./road-timing";
import { loadOffice, NO_OFFICE } from "./workspaces";

const MISSING_PLAN = "That plan no longer exists. Go back to the plan list to see the current plans.";
const MISSING_STOP = "That visit is no longer on this route. Refresh the page to see the current route.";

/** Leads the engine may plan. One with a follow-up is already booked by its rep, so it gets no second visit. */
async function loadPlannableLeads(workspaceId: string) {
  return db.lead.findMany({ where: { workspaceId, id: { notIn: await openFollowUpLeadIds(workspaceId) } } });
}

type PlanWithDays = Plan & { routeDays: RouteDay[] };

const statusesOf = (routeDays: { stops: { status: VisitStatus }[] }[]) =>
  routeDays.flatMap((day) => day.stops.map((stop) => stop.status));

/** @returns The team's plans as list rows, newest first */
export async function loadPlanSummaries(workspaceId: string): Promise<PlanSummary[]> {
  const [plans, routeDays, reps] = await Promise.all([
    db.plan.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" } }),
    db.routeDay.findMany({ where: { workspaceId }, select: { planId: true, stops: { select: { status: true } } } }),
    db.salesRep.findMany({ where: { workspaceId } }),
  ]);
  const repsById = new Map(reps.map((rep) => [rep.id, rep]));
  return plans.map((plan) =>
    toPlanSummary(plan, statusesOf(routeDays.filter((day) => day.planId === plan.id)), repsById),
  );
}

/** @returns The plan with its routes, reps, leads, backlog and per-rep totals, or null when there is no such plan */
export async function loadPlan(workspaceId: string, id: string): Promise<PlanView | null> {
  if (!isObjectId(id)) return null;
  const plan = await db.plan.findFirst({ where: { id, workspaceId }, include: { routeDays: true } });
  if (!plan) return null;

  const repOrder = new Map(plan.repIds.map((repId, index) => [repId, index]));
  const routeDays = plan.routeDays
    .map(toRouteDayView)
    .sort((a, b) => a.date.localeCompare(b.date) || (repOrder.get(a.repId) ?? 0) - (repOrder.get(b.repId) ?? 0));
  const leadIds = new Set([
    ...routeDays.flatMap((day) => day.stops.map((stop) => stop.leadId)),
    ...plan.backlog.map((item) => item.leadId),
  ]);
  const [reps, leads] = await Promise.all([
    db.salesRep.findMany({ where: { workspaceId, id: { in: plan.repIds } } }),
    db.lead.findMany({ where: { workspaceId, id: { in: [...leadIds] } } }),
  ]);
  const repsById = new Map(reps.map((rep) => [rep.id, rep]));
  const leadsById = new Map(leads.map((lead) => [lead.id, lead]));

  return {
    ...toPlanSummary(plan, statusesOf(routeDays), repsById),
    rules: plan.rules,
    shift: shiftOf(plan.rules),
    office: plan.office,
    days: workingDays(plan.startDate, plan.horizon, plan.dayCount).map(toDay),
    routeDays,
    leads: Object.fromEntries(leads.map((lead) => [lead.id, toPlanLead(lead)])),
    backlog: plan.backlog.map(({ leadId, reason }) => ({ leadId, reason })),
    repTotals: sumRepTotals(plan.repIds, routeDays, leadsById),
  };
}

/**
 * Build a plan with the engine from the stored leads and save it.
 *
 * @param input - See `CreatePlanInput`. An empty name gets a default like "Week of 28 Dec".
 * @param options.today - Today at the office. The start date may be at most a year after it.
 * @returns The new plan's id, or field errors
 */
export async function createPlan(
  workspaceId: string,
  input: unknown,
  options: { today?: Day } = {},
): Promise<ActionResult<{ id: string }>> {
  const parsed = parseCreatePlan(input, options.today ?? officeToday());
  if (!parsed.ok) return parsed;
  const { name, startDate, horizon, dayCount, shift, travelMode } = parsed.data;

  const [reps, leads, office] = await Promise.all([
    db.salesRep.findMany({
      where: { workspaceId, id: { in: parsed.data.repIds.filter(isObjectId) }, active: true },
      orderBy: { createdAt: "asc" },
    }),
    loadPlannableLeads(workspaceId),
    loadOffice(workspaceId),
  ]);
  if (!office) return fail(NO_OFFICE, "invalid");
  if (reps.length === 0) {
    const message = "Pick at least one active rep. Reps that are switched off cannot be planned.";
    return fail(message, "invalid", { repIds: message });
  }
  if (leads.length === 0) {
    return fail("There are no leads to plan yet. Find leads first, then make the plan.", "invalid");
  }

  const dates = workingDays(startDate, horizon, dayCount);
  const rules = planRulesFor(shift, travelMode);
  const result = buildPlan({
    leads: leads.map(toEngineLead),
    reps: reps.map((rep) => ({ id: rep.id })),
    dates,
    office,
    rules,
  });

  const plan = await db.plan.create({
    data: {
      workspaceId,
      name: name ?? defaultPlanName(horizon, dates),
      startDate,
      horizon,
      dayCount,
      travelMode,
      repIds: reps.map((rep) => rep.id),
      office,
      rules,
      totals: result.totals,
      backlog: result.backlog,
    },
  });
  try {
    await db.routeDay.createMany({
      data: result.routeDays.map((day) => ({
        planId: plan.id,
        workspaceId,
        repId: day.repId,
        date: day.date,
        stops: day.stops,
        totals: day.totals,
        roadPath: [],
      })),
    });
  } catch (error) {
    // A plan without its routes is worse than no plan, so the half-made one is removed.
    await db.plan.delete({ where: { id: plan.id } });
    throw error;
  }
  // The planner estimated travel in straight lines; each day is now ordered and timed on real roads
  // or footpaths. Days not reached in time keep the estimate until they are first opened.
  await timePlanOnRoads(workspaceId, plan.id);
  return ok({ id: plan.id });
}

/**
 * What a plan with these settings would give the team, worked out without saving anything, so the
 * manager sees the workload and how long covering every lead takes before assigning it.
 *
 * @param input - The same fields as `createPlan`; the name is ignored
 * @returns The forecast, or field errors keyed like `createPlan`'s
 */
export async function forecastNewPlan(
  workspaceId: string,
  input: unknown,
  options: { today?: Day } = {},
): Promise<ActionResult<PlanForecast>> {
  const parsed = parseCreatePlan(input, options.today ?? officeToday());
  if (!parsed.ok) return parsed;
  const { startDate, horizon, dayCount, shift, travelMode } = parsed.data;
  const [reps, leads, office] = await Promise.all([
    db.salesRep.findMany({
      where: { workspaceId, id: { in: parsed.data.repIds.filter(isObjectId) }, active: true },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    }),
    loadPlannableLeads(workspaceId),
    loadOffice(workspaceId),
  ]);
  if (!office) return fail(NO_OFFICE, "invalid");
  if (reps.length === 0) return fail("Pick at least one active rep to see the forecast.", "invalid");
  const forecast = forecastPlan({
    leads: leads.map(toEngineLead),
    reps,
    dates: workingDays(startDate, horizon, dayCount),
    office,
    rules: planRulesFor(shift, travelMode),
  });
  return ok({ ...forecast, finishesOn: forecast.finishesOn ? toDay(forecast.finishesOn) : null });
}

/**
 * Delete a plan and its routes.
 *
 * @returns The plan's id, plus its name and reps so they can be told
 */
export async function deletePlan(
  workspaceId: string,
  id: unknown,
): Promise<ActionResult<{ id: string; name: string; repIds: string[] }>> {
  if (!isObjectId(id)) return fail(MISSING_PLAN, "not_found");
  const plan = await db.plan.findFirst({ where: { id, workspaceId }, select: { id: true, name: true, repIds: true } });
  if (!plan) return fail(MISSING_PLAN, "not_found");
  await db.plan.delete({ where: { id } });
  return ok({ id, name: plan.name, repIds: plan.repIds });
}

/** Give a plan a new name. */
export async function renamePlan(
  workspaceId: string,
  id: unknown,
  name: unknown,
): Promise<ActionResult<{ id: string; name: string }>> {
  const parsed = planNameSchema.safeParse(name);
  if (!parsed.success) {
    const message = parsed.error.issues[0].message;
    return fail(message, "invalid", { name: message });
  }
  if (!isObjectId(id)) return fail(MISSING_PLAN, "not_found");
  const changed = await db.plan.updateMany({ where: { id, workspaceId }, data: { name: parsed.data } });
  return changed.count === 0 ? fail(MISSING_PLAN, "not_found") : ok({ id, name: parsed.data });
}

/**
 * Record how a visit went.
 *
 * @param input - See `SetStopStatusInput`. Leaving `note` out keeps the note already there.
 * @param actor - Who is recording it. A rep may only record stops on their own routes.
 * @returns The stop as saved, with its plan id, and whether this change finished the rep's day
 */
export async function setStopStatus(input: unknown, actor: Actor): Promise<ActionResult<StopStatusResult>> {
  const parsed = setStopStatusSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { routeDayId, leadId, status, note, sale } = parsed.data;
  if (!isObjectId(routeDayId) || !isObjectId(leadId)) return fail(MISSING_STOP, "not_found");

  const routeDay = await db.routeDay.findFirst({ where: { id: routeDayId, workspaceId: actor.workspaceId } });
  const stop = routeDay?.stops.find((each) => each.leadId === leadId);
  if (!routeDay || !stop) return fail(MISSING_STOP, "not_found");
  if (!actsFor(actor, routeDay.repId)) return forbidden(NOT_YOUR_ROUTE);

  const savedNote = note === undefined ? (stop.note ?? null) : note;
  const savedSale = nextSale(status, sale, stop.sale ?? null, new Date());
  await db.routeDay.update({
    where: { id: routeDayId },
    data: { stops: { updateMany: { where: { leadId }, data: { status, note: savedNote, sale: savedSale } } } },
  });
  // The day is finished when this change recorded its last open stop.
  const othersOpen = routeDay.stops.some((each) => each.leadId !== leadId && each.status === "PLANNED");
  const dayComplete = stop.status === "PLANNED" && status !== "PLANNED" && !othersOpen;
  return ok({ planId: routeDay.planId, routeDayId, leadId, status, note: savedNote, sale: toSaleView(savedSale), dayComplete });
}

const visitOrder = (stops: { leadId: string }[]) => stops.map((stop) => stop.leadId).join(",");

/**
 * The stored day with its new route. The road path follows the stops, so it is dropped when they
 * change. The new times are the planner's estimate again, so the day is timed on real travel anew.
 */
function withNewRoute(stored: RouteDay, { stops, totals }: RebuiltDay): RouteDay {
  const isSameRoute = visitOrder(stops) === visitOrder(stored.stops);
  return { ...stored, stops, totals, roadPath: isSameRoute ? stored.roadPath : [], roadTimed: false };
}

/**
 * Plan the rest of a plan again from today.
 *
 * Days before today stay, and so does any day a rep has already started. The
 * engine rebuilds every other day from the leads that are still open: SKIPPED
 * stops go back into the pool, leads that were visited or said no are left
 * out, and reps who were switched off or deleted get no new visits. Totals
 * and backlog are updated. The ceiling and baseline keep describing the
 * plan as first made.
 *
 * @param options.today - Today at the office, replaceable in tests
 * @returns How many open visits moved to another rep or day, and how many leads gained a visit
 */
export async function replanRemaining(
  workspaceId: string,
  planId: unknown,
  options: { today?: Day; timeBudgetMs?: number } = {},
): Promise<ActionResult<ReplanResult>> {
  if (!isObjectId(planId)) return fail(MISSING_PLAN, "not_found");
  const plan: PlanWithDays | null = await db.plan.findFirst({ where: { id: planId, workspaceId }, include: { routeDays: true } });
  if (!plan) return fail(MISSING_PLAN, "not_found");

  const today = options.today ?? officeToday();
  const split = splitForReplan(plan.routeDays, today);
  if (split.openDays.length === 0) {
    return fail("Every day of this plan has passed or is under way, so there is nothing left to plan. Make a new plan instead.", "invalid");
  }
  const [activeReps, leads] = await Promise.all([
    db.salesRep.findMany({ where: { workspaceId, id: { in: plan.repIds }, active: true }, select: { id: true } }),
    loadPlannableLeads(workspaceId),
  ]);
  const activeIds = new Set(activeReps.map((rep) => rep.id));
  if (activeIds.size === 0) {
    return fail("None of this plan's reps are active. Switch a rep back on, then plan again.", "invalid");
  }

  const remaining = planRemaining({
    split,
    leads: leads.map(toEngineLead),
    activeRepIds: plan.repIds.filter((repId) => activeIds.has(repId)),
    office: plan.office,
    rules: plan.rules,
    existingBacklog: plan.backlog,
    timeBudgetMs: options.timeBudgetMs,
  });

  const rebuiltById = new Map(remaining.days.map((day) => [day.id, day]));
  const finalDays = plan.routeDays.map((day) => rebuiltById.get(day.id) ?? day);
  const sum = (pick: (day: (typeof finalDays)[number]) => number) => finalDays.reduce((total, day) => total + pick(day), 0);
  const totals = {
    ...plan.totals,
    visits: sum((day) => day.stops.length),
    points: sum((day) => day.totals.points),
    km: roundKm(sum((day) => day.totals.km)),
  };

  // Prisma has no bulk update with different values per row, and one update per day costs a round
  // trip each: 14 seconds for a month. So the days are put back whole, under the ids they had.
  await db.$transaction([
    db.routeDay.deleteMany({ where: { id: { in: [...rebuiltById.keys()] } } }),
    db.routeDay.createMany({
      data: plan.routeDays.flatMap((stored) => {
        const rebuilt = rebuiltById.get(stored.id);
        return rebuilt ? [withNewRoute(stored, rebuilt)] : [];
      }),
    }),
    db.plan.update({ where: { id: plan.id }, data: { totals, backlog: remaining.backlog } }),
  ]);
  return ok({ moved: remaining.moved, added: remaining.added });
}

/**
 * The plan a rep's home screen opens: the one running today, else the next one to start, else the
 * newest one they were on.
 *
 * @param today - Today at the office
 * @returns The plan's id, or null when the rep is on no plan
 */
export async function findRepPlanId(repId: string, today: Day): Promise<string | null> {
  if (!isObjectId(repId)) return null;
  const plans = await db.plan.findMany({
    where: { repIds: { has: repId } },
    orderBy: { createdAt: "desc" },
    select: { id: true, startDate: true, horizon: true, dayCount: true },
  });
  const spans = plans.map((plan) => {
    const days = workingDays(plan.startDate, plan.horizon, plan.dayCount).map(toDay);
    return { id: plan.id, first: days[0] ?? toDay(plan.startDate), last: days[days.length - 1] ?? toDay(plan.startDate) };
  });
  const running = spans.find((span) => span.first <= today && today <= span.last);
  if (running) return running.id;
  const upcoming = spans.filter((span) => span.first > today).sort((a, b) => a.first.localeCompare(b.first))[0];
  return upcoming?.id ?? spans[0]?.id ?? null;
}

/**
 * What each extra rep would buy on this plan's dates and rules, over the leads stored now.
 *
 * @returns One point per team size from 1 to 6, or an empty list when there is no such plan
 */
export async function loadRepCurve(workspaceId: string, planId: string): Promise<RepCurvePoint[]> {
  if (!isObjectId(planId)) return [];
  const plan = await db.plan.findFirst({
    where: { id: planId, workspaceId },
    select: { startDate: true, horizon: true, dayCount: true, office: true, rules: true },
  });
  if (!plan) return [];
  const leads = await db.lead.findMany({ where: { workspaceId } });
  return repCountCurve({
    leads: leads.map(toEngineLead),
    dates: workingDays(plan.startDate, plan.horizon, plan.dayCount),
    office: plan.office,
    rules: plan.rules,
  });
}
