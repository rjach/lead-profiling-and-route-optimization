import { OFFICE_TIME_ZONE } from "@/lib/config";
import { db } from "@/lib/db";
import type { NotificationKind } from "@/lib/notification-kinds";

import {
  createNotifications,
  deleteSubscriptionsByEndpoint,
  loadSubscriptions,
  recipientsWanting,
  type NotificationMessage,
} from "../data/notifications";
import { listAdminIds, loadRepAccounts } from "../data/users";
import { publishLive } from "../live";
import { isObjectId } from "../dates";
import { sendPush } from "./push";

// Everything here runs after the response, through `after()`, so a slow push service never holds
// up the person who clicked. Failures are logged and swallowed: the action itself already worked.

const dayLabel = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

export type NotifyOptions = {
  /** What the message is about. People who turned this kind off are skipped. Unset: everyone gets it. */
  kind?: NotificationKind;
  /** Push tag: a newer push with the same tag replaces the older one on the device. */
  tag?: string;
};

/** Saves the message in the inbox of each person who wants it, then pushes it to their devices. */
export async function notify(userIds: readonly string[], message: NotificationMessage, options: NotifyOptions = {}): Promise<void> {
  const recipients = await recipientsWanting(userIds, options.kind);
  if (recipients.length === 0) return;
  await createNotifications(recipients, message);
  // Open tabs hear about it at once; phones with the app closed get the push below.
  await publishLive(recipients, { type: "notification", title: message.title });
  const gone = await sendPush(await loadSubscriptions(recipients), message, options.tag);
  await deleteSubscriptionsByEndpoint(gone);
}

/** Runs an event and keeps any failure out of the request that triggered it. */
async function quietly(event: string, work: () => Promise<void>): Promise<void> {
  try {
    await work();
  } catch (error) {
    console.error(`Could not send the "${event}" notification:`, error);
  }
}

/** @returns The rep's own itinerary for a plan */
export function itineraryUrl(planId: string, repId: string): string {
  return `/itinerary/${planId}/${repId}`;
}

/** Tells every rep on a new plan what they have been given. */
export function planAssigned(planId: string): Promise<void> {
  return quietly("plan assigned", async () => {
    if (!isObjectId(planId)) return;
    const plan = await db.plan.findUnique({ where: { id: planId }, include: { routeDays: true } });
    if (!plan) return;
    const accounts = await loadRepAccounts(plan.repIds);
    await Promise.all(
      plan.repIds.map(async (repId) => {
        const account = accounts.get(repId);
        if (!account) return;
        const days = plan.routeDays.filter((day) => day.repId === repId && day.stops.length > 0);
        days.sort((a, b) => a.date.getTime() - b.date.getTime());
        const visits = days.reduce((total, day) => total + day.stops.length, 0);
        const body =
          visits === 0
            ? `${plan.name} has no visits for you yet.`
            : `${plural(visits, "visit")} over ${plural(days.length, "day")}, starting ${dayLabel.format(days[0].date)}.`;
        await notify(
          [account.userId],
          { title: `New route: ${plan.name}`, body, url: itineraryUrl(plan.id, repId) },
          { kind: "NEW_ROUTE", tag: `plan-${plan.id}` },
        );
      }),
    );
  });
}

/** Tells the plan's reps that the days ahead were planned again. */
export function planReplanned(planId: string): Promise<void> {
  return quietly("plan replanned", async () => {
    if (!isObjectId(planId)) return;
    const plan = await db.plan.findUnique({ where: { id: planId }, select: { id: true, name: true, repIds: true } });
    if (!plan) return;
    const accounts = await loadRepAccounts(plan.repIds);
    await Promise.all(
      [...accounts].map(([repId, account]) =>
        notify(
          [account.userId],
          {
            title: "Your route changed",
            body: `${plan.name} was planned again from today. Check your stops before you head out.`,
            url: itineraryUrl(plan.id, repId),
          },
          { kind: "ROUTE_CHANGED", tag: `plan-${plan.id}` },
        ),
      ),
    );
  });
}

/** Tells the reps of a deleted plan that its visits are gone. */
export function planDeleted(planName: string, repIds: readonly string[]): Promise<void> {
  return quietly("plan deleted", async () => {
    const accounts = await loadRepAccounts([...repIds]);
    const userIds = [...accounts.values()].map((account) => account.userId);
    await notify(userIds, { title: "Plan removed", body: `${planName} was deleted, so its visits are off your list.`, url: "/" }, { kind: "ROUTE_CHANGED" });
  });
}

/** Tells a rep an admin booked them a return visit. */
export function followUpBooked(followUpId: string): Promise<void> {
  return quietly("follow-up booked", async () => {
    if (!isObjectId(followUpId)) return;
    const followUp = await db.followUp.findUnique({ where: { id: followUpId } });
    if (!followUp) return;
    const [account, lead] = await Promise.all([
      loadRepAccounts([followUp.repId]).then((accounts) => accounts.get(followUp.repId)),
      db.lead.findUnique({ where: { id: followUp.leadId }, select: { name: true } }),
    ]);
    if (!account || !lead) return;
    await notify([account.userId], {
      title: `Follow-up: ${lead.name}`,
      body: `Go back on ${dayLabel.format(followUp.dueDate)}.${followUp.note ? ` ${followUp.note}` : ""}`,
      url: "/",
    }, { kind: "FOLLOW_UP" });
  });
}

/** Tells the admins a rep has recorded every stop of a day. */
export function dayFinished(routeDayId: string): Promise<void> {
  return quietly("day finished", async () => {
    if (!isObjectId(routeDayId)) return;
    const day = await db.routeDay.findUnique({ where: { id: routeDayId } });
    if (!day) return;
    const rep = await db.salesRep.findUnique({ where: { id: day.repId }, select: { name: true } });
    const count = (status: string) => day.stops.filter((stop) => stop.status === status).length;
    const body = `${count("VISITED")} visited, ${count("SKIPPED")} skipped, ${count("NOT_INTERESTED")} not interested.`;
    await notify(await listAdminIds(day.workspaceId), {
      title: `${rep?.name ?? "A rep"} finished ${dayLabel.format(day.date)}`,
      body,
      url: `/plans/${day.planId}`,
    }, { kind: "REP_FINISHED_STOPS" });
  });
}

const timeLabel = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: OFFICE_TIME_ZONE });

/** @returns The rep's name and team, or null when the rep is gone */
async function findRep(repId: string): Promise<{ name: string; workspaceId: string } | null> {
  if (!isObjectId(repId)) return null;
  return db.salesRep.findUnique({ where: { id: repId }, select: { name: true, workspaceId: true } });
}

/** Tells the admins a rep has left to start the day's stops. */
export function repHeadedOut(repId: string, at: Date): Promise<void> {
  return quietly("rep headed out", async () => {
    const rep = await findRep(repId);
    if (!rep) return;
    await notify(
      await listAdminIds(rep.workspaceId),
      { title: `${rep.name} headed out`, body: `Started the day at ${timeLabel.format(at)}. Follow along on the Overview.`, url: "/" },
      { kind: "REP_HEADED_OUT", tag: `journey-${repId}` },
    );
  });
}

/** Tells the admins a rep ended their day, so their position is no longer shared. */
export function repEndedDay(repId: string, at: Date): Promise<void> {
  return quietly("rep ended day", async () => {
    const rep = await findRep(repId);
    if (!rep) return;
    await notify(
      await listAdminIds(rep.workspaceId),
      { title: `${rep.name} ended their day`, body: `Stopped sharing where they are at ${timeLabel.format(at)}.`, url: "/reps" },
      { kind: "REP_ENDED_DAY", tag: `journey-${repId}` },
    );
  });
}

/** Tells the admins a rep used the login they were given for the first time. */
export function repFirstSignIn(repId: string): Promise<void> {
  return quietly("rep first sign-in", async () => {
    const rep = await findRep(repId);
    if (!rep) return;
    await notify(
      await listAdminIds(rep.workspaceId),
      { title: `${rep.name} signed in`, body: "Their login works. They will see their routes once they are on a plan.", url: "/reps" },
      { kind: "REP_FIRST_SIGN_IN" },
    );
  });
}
