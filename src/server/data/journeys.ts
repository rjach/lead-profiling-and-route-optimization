import { z } from "zod";

import { db } from "@/lib/db";

import { actsFor, NOT_LINKED, type Actor } from "../access";
import { fromDay, isObjectId, officeToday, toDay } from "../dates";
import { fail, failFromZod, forbidden, ok, type ActionResult } from "../result";
import type { Day, JourneyPointInput, JourneyView, LatLngPoint } from "../types";

/** About a full day at one point every 25 m. Past this the trail stops growing but the position still updates. */
const MAX_TRAIL_POINTS = 6000;
/** Points one request may carry: a few minutes offline at most. */
const MAX_POINTS_PER_BATCH = 200;
/** Points drawn per journey on the map. More only slows the phone down. */
const MAX_DRAWN_POINTS = 800;
/** A position older than this is not worth keeping, and one from the future is a wrong clock. */
const MAX_POINT_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;

const NOT_TODAY = "A journey can only be started on today's route. Switch to today, then try again.";
const NO_JOURNEY = "This journey no longer exists. Reload the page to see your route.";
const JOURNEY_ENDED = "This journey has ended. Start it again to keep sharing your location.";
const NOT_YOUR_JOURNEY = "This journey belongs to another rep.";

const point = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});

const startSchema = z.object({
  repId: z.string().refine(isObjectId, "Pick a rep."),
  date: z.string().refine((day) => fromDay(day) !== null, "Pick a working day."),
  point,
});

const pointsSchema = z
  .array(point.extend({ at: z.string().datetime() }))
  .min(1)
  .max(MAX_POINTS_PER_BATCH);

type JourneyRecord = NonNullable<Awaited<ReturnType<typeof db.journey.findFirst>>>;

/** Keeps every `step`th point and always the last, so a long trail still ends where the rep is. */
function thin(points: LatLngPoint[], keep: number): LatLngPoint[] {
  if (points.length <= keep) return points;
  const step = Math.ceil(points.length / keep);
  const kept = points.filter((_, index) => index % step === 0);
  const last = points[points.length - 1];
  if (kept[kept.length - 1] !== last) kept.push(last);
  return kept;
}

/** Splits the trail into stretches, so the map leaves a gap where the app was closed. */
function toStretches(trail: JourneyRecord["trail"]): LatLngPoint[][] {
  const bySegment = new Map<number, LatLngPoint[]>();
  for (const { lat, lng, segment } of trail) {
    const stretch = bySegment.get(segment) ?? [];
    stretch.push({ lat, lng });
    bySegment.set(segment, stretch);
  }
  const share = Math.max(2, Math.floor(MAX_DRAWN_POINTS / Math.max(1, bySegment.size)));
  return [...bySegment.values()].filter((stretch) => stretch.length > 1).map((stretch) => thin(stretch, share));
}

/** @returns The journey as the screens show it */
export function toJourneyView(record: JourneyRecord): JourneyView {
  return {
    id: record.id,
    date: toDay(record.date),
    status: record.status,
    startedAt: record.startedAt.toISOString(),
    endedAt: record.endedAt?.toISOString() ?? null,
    lastSeenAt: record.lastSeenAt.toISOString(),
    lastPoint: { lat: record.lastPoint.lat, lng: record.lastPoint.lng },
    trail: toStretches(record.trail),
  };
}

/**
 * The rep's journeys on the given days.
 *
 * @param days - "YYYY-MM-DD"
 * @returns Journeys keyed by day. Days without one are left out.
 */
export async function loadJourneys(
  workspaceId: string,
  repId: string,
  days: readonly Day[],
): Promise<Record<Day, JourneyView>> {
  if (!isObjectId(repId) || days.length === 0) return {};
  const dates = days.flatMap((day) => fromDay(day) ?? []);
  const records = await db.journey.findMany({ where: { workspaceId, repId, date: { in: dates } } });
  return Object.fromEntries(records.map((record) => [toDay(record.date), toJourneyView(record)]));
}

/**
 * Start the rep's journey for today from where they are, or pick it back up.
 *
 * A journey that is already on (the app was closed, or the phone restarted) continues as a new
 * stretch from the new position. One that was ended opens again. A journey left on from an earlier
 * day is ended first, so a rep is never on two journeys.
 *
 * @param input - `repId`, today's `date` "YYYY-MM-DD" and the current `point`
 */
export async function startJourney(input: unknown, actor: Actor, hooks: JourneyHooks = {}): Promise<ActionResult<JourneyView>> {
  const parsed = startSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { repId, date, point: here } = parsed.data;
  if (actor.role !== "ADMIN" && !actor.repId) return forbidden(NOT_LINKED);
  if (!actsFor(actor, repId)) return forbidden(NOT_YOUR_JOURNEY);
  if (date !== officeToday()) return fail(NOT_TODAY, "invalid");
  const { workspaceId } = actor;
  // An admin may start a journey for any rep, but only one of their own team.
  if ((await db.salesRep.count({ where: { id: repId, workspaceId } })) === 0) return forbidden(NOT_YOUR_JOURNEY);

  const day = fromDay(date) as Date;
  const now = new Date();
  await db.journey.updateMany({
    where: { repId, status: "ACTIVE", date: { not: day } },
    data: { status: "ENDED", endedAt: now },
  });

  const existing = await db.journey.findUnique({ where: { repId_date: { repId, date: day } } });
  const trailPoint = (segment: number) => ({ ...here, at: now, segment });
  if (!existing) {
    const created = await db.journey.create({
      data: { workspaceId, repId, date: day, lastPoint: here, lastSeenAt: now, startedAt: now, trail: [trailPoint(1)] },
    });
    hooks.onStateChange?.(repId, "started", now);
    return ok(toJourneyView(created));
  }
  const segment = existing.segment + 1;
  const hasRoom = existing.trail.length < MAX_TRAIL_POINTS;
  const updated = await db.journey.update({
    where: { id: existing.id },
    data: {
      status: "ACTIVE",
      endedAt: null,
      segment,
      lastPoint: here,
      lastSeenAt: now,
      ...(hasRoom ? { trail: { push: [trailPoint(segment)] } } : {}),
    },
  });
  // Picking up a journey that was still on is the app reopening, not the rep heading out again.
  if (existing.status !== "ACTIVE") hooks.onStateChange?.(repId, "started", now);
  return ok(toJourneyView(updated));
}

/** @returns The points worth keeping: real times, oldest first */
function usablePoints(points: JourneyPointInput[], now: number) {
  return points
    .map((each) => ({ lat: each.lat, lng: each.lng, at: new Date(each.at) }))
    .filter(({ at }) => now - at.getTime() < MAX_POINT_AGE_MS && at.getTime() - now < MAX_CLOCK_SKEW_MS)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}

/**
 * Add positions the phone collected to an active journey.
 *
 * @param points - Up to 200, each `{ lat, lng, at }` with `at` an ISO timestamp
 * @returns How many were stored. Zero when the trail is full; the position still moves.
 */
export async function recordJourneyPoints(
  journeyId: unknown,
  points: unknown,
  actor: Actor,
): Promise<ActionResult<{ stored: number }>> {
  if (!isObjectId(journeyId)) return fail(NO_JOURNEY, "not_found");
  const parsed = pointsSchema.safeParse(points);
  if (!parsed.success) return failFromZod(parsed.error);
  const journey = await db.journey.findFirst({
    where: { id: journeyId, workspaceId: actor.workspaceId },
    select: { repId: true, status: true, segment: true, lastSeenAt: true, trail: { select: { at: true } } },
  });
  if (!journey) return fail(NO_JOURNEY, "not_found");
  if (!actsFor(actor, journey.repId)) return forbidden(NOT_YOUR_JOURNEY);
  if (journey.status !== "ACTIVE") return fail(JOURNEY_ENDED, "invalid");

  // A retried request must not add the same points twice.
  const fresh = usablePoints(parsed.data, Date.now()).filter(({ at }) => at > journey.lastSeenAt);
  if (fresh.length === 0) return ok({ stored: 0 });
  const room = Math.max(0, MAX_TRAIL_POINTS - journey.trail.length);
  const stored = fresh.slice(0, room).map((each) => ({ ...each, segment: journey.segment }));
  const latest = fresh[fresh.length - 1];
  await db.journey.update({
    where: { id: journeyId },
    data: {
      lastPoint: { lat: latest.lat, lng: latest.lng },
      lastSeenAt: latest.at,
      ...(stored.length > 0 ? { trail: { push: stored } } : {}),
    },
  });
  return ok({ stored: stored.length });
}

/** Lets the caller react when a rep really heads out or ends the day, such as telling the admins. */
export type JourneyHooks = { onStateChange?: (repId: string, change: "started" | "ended", at: Date) => void };

/** End a journey. Tracking stops and the rep is no longer shown as out. */
export async function endJourney(journeyId: unknown, actor: Actor, hooks: JourneyHooks = {}): Promise<ActionResult<JourneyView>> {
  if (!isObjectId(journeyId)) return fail(NO_JOURNEY, "not_found");
  const journey = await db.journey.findFirst({
    where: { id: journeyId, workspaceId: actor.workspaceId },
    select: { repId: true, status: true },
  });
  if (!journey) return fail(NO_JOURNEY, "not_found");
  if (!actsFor(actor, journey.repId)) return forbidden(NOT_YOUR_JOURNEY);
  const now = new Date();
  const updated = await db.journey.update({
    where: { id: journeyId },
    data: journey.status === "ENDED" ? {} : { status: "ENDED", endedAt: now },
  });
  if (journey.status !== "ENDED") hooks.onStateChange?.(journey.repId, "ended", now);
  return ok(toJourneyView(updated));
}
