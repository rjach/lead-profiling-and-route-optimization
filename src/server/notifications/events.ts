import { db } from "@/lib/db";

import {
  createNotifications,
  deleteSubscriptionsByEndpoint,
  loadSubscriptions,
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

/** Saves the message in each inbox, then pushes it to their devices. */
export async function notify(userIds: readonly string[], message: NotificationMessage, tag?: string): Promise<void> {
  if (userIds.length === 0) return;
  await createNotifications(userIds, message);
  // Open tabs hear about it at once; phones with the app closed get the push below.
  await publishLive(userIds, { type: "notification", title: message.title });
  const gone = await sendPush(await loadSubscriptions(userIds), message, tag);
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
        await notify([account.userId], { title: `New route: ${plan.name}`, body, url: itineraryUrl(plan.id, repId) }, `plan-${plan.id}`);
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
          `plan-${plan.id}`,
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
    await notify(userIds, { title: "Plan removed", body: `${planName} was deleted, so its visits are off your list.`, url: "/" });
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
    });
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
    });
  });
}
