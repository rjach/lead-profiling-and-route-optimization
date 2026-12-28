import { z } from "zod";

import { db } from "@/lib/db";
import {
  DEFAULT_NOTIFICATION_PREFS,
  NOTIFICATION_KINDS,
  isNotificationKind,
  readNotificationPrefs,
  wantsNotification,
  type NotificationKind,
  type NotificationPrefs,
} from "@/lib/notification-kinds";

import { isObjectId } from "../dates";
import { fail, ok, type ActionResult } from "../result";
import type { NotificationView } from "../types";

/** The newest messages an inbox shows. Older ones stay stored but out of the way. */
const INBOX_LIMIT = 50;
const DEVICE_MAX_LENGTH = 60;

export type NotificationMessage = {
  title: string;
  body: string;
  url?: string | null;
  /** A team invite the message carries, answered from the inbox. */
  inviteId?: string | null;
};

/** A push subscription as the browser serialises it with `JSON.stringify(subscription)`. */
export const pushSubscriptionSchema = z.object({
  endpoint: z.url().max(2048).refine((url) => url.startsWith("https://"), "Push endpoints must use https."),
  keys: z.object({ p256dh: z.string().min(1).max(256), auth: z.string().min(1).max(256) }),
});

export type StoredSubscription = { endpoint: string; p256dh: string; auth: string };

/** @returns The newest messages for one person, newest first */
export async function loadNotifications(userId: string): Promise<NotificationView[]> {
  if (!isObjectId(userId)) return [];
  const rows = await db.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: INBOX_LIMIT });
  const inviteIds = rows.flatMap((row) => (row.inviteId ? [row.inviteId] : []));
  const invites = inviteIds.length
    ? await db.repInvite.findMany({ where: { id: { in: inviteIds }, userId }, select: { id: true, status: true, workspaceId: true } })
    : [];
  const teams = invites.length
    ? await db.workspace.findMany({ where: { id: { in: invites.map((invite) => invite.workspaceId) } }, select: { id: true, name: true } })
    : [];
  const teamNames = new Map(teams.map((team) => [team.id, team.name]));
  const inviteById = new Map(
    invites.map((invite) => [invite.id, { id: invite.id, status: invite.status, teamName: teamNames.get(invite.workspaceId) ?? "the team" }]),
  );
  return rows.map(({ id, title, body, url, inviteId, readAt, createdAt }) => {
    return {
      id,
      title,
      body,
      url,
      invite: (inviteId && inviteById.get(inviteId)) || null,
      read: readAt !== null,
      createdAt: createdAt.toISOString(),
    };
  });
}

// MongoDB skips rows where the field is missing when asked for null, so both are covered.
const UNREAD = { OR: [{ readAt: null }, { readAt: { isSet: false } }] };

/** @returns How many messages the person has not opened */
export async function countUnread(userId: string): Promise<number> {
  if (!isObjectId(userId)) return 0;
  return db.notification.count({ where: { userId, ...UNREAD } });
}

/** Marks every message of one person as read. */
export async function markAllRead(userId: string): Promise<ActionResult<{ count: number }>> {
  const { count } = await db.notification.updateMany({ where: { userId, ...UNREAD }, data: { readAt: new Date() } });
  return ok({ count });
}

/** Stores one message per person. */
export async function createNotifications(userIds: readonly string[], message: NotificationMessage): Promise<void> {
  const recipients = [...new Set(userIds)].filter(isObjectId);
  if (recipients.length === 0) return;
  await db.notification.createMany({
    data: recipients.map((userId) => ({
      userId,
      title: message.title,
      body: message.body,
      url: message.url ?? null,
      inviteId: message.inviteId ?? null,
    })),
  });
}

/**
 * Saves a device's push subscription for a person. The same device subscribing again, even as
 * someone else after a sign-out, moves the row rather than adding a second one.
 */
export async function savePushSubscription(userId: string, input: unknown, device: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = pushSubscriptionSchema.safeParse(input);
  if (!parsed.success) return fail("This browser sent a subscription Rounds cannot use. Reload and try again.", "invalid");
  const { endpoint, keys } = parsed.data;
  const label = typeof device === "string" ? device.slice(0, DEVICE_MAX_LENGTH) : null;
  const data = { userId, p256dh: keys.p256dh, auth: keys.auth, device: label };
  const saved = await db.pushSubscription.upsert({ where: { endpoint }, create: { endpoint, ...data }, update: data });
  return ok({ id: saved.id });
}

/** Forgets one device for one person. Someone else's device with the same URL is left alone. */
export async function deletePushSubscription(userId: string, endpoint: unknown): Promise<ActionResult<{ removed: number }>> {
  if (typeof endpoint !== "string") return ok({ removed: 0 });
  const { count } = await db.pushSubscription.deleteMany({ where: { userId, endpoint } });
  return ok({ removed: count });
}

/** @returns Every device subscribed for these people */
export async function loadSubscriptions(userIds: readonly string[]): Promise<StoredSubscription[]> {
  const recipients = [...new Set(userIds)].filter(isObjectId);
  if (recipients.length === 0) return [];
  return db.pushSubscription.findMany({
    where: { userId: { in: recipients } },
    select: { endpoint: true, p256dh: true, auth: true },
  });
}

/** Drops subscriptions the push service says are gone. */
export async function deleteSubscriptionsByEndpoint(endpoints: readonly string[]): Promise<void> {
  if (endpoints.length === 0) return;
  await db.pushSubscription.deleteMany({ where: { endpoint: { in: [...endpoints] } } });
}

/** @returns How many devices a person has subscribed */
export async function countSubscriptions(userId: string): Promise<number> {
  if (!isObjectId(userId)) return 0;
  return db.pushSubscription.count({ where: { userId } });
}

const prefsSchema = z.object({
  enabled: z.boolean("Say whether notifications are on."),
  muted: z.array(z.string()).max(NOTIFICATION_KINDS.length).transform((ids) => [...new Set(ids)].filter(isNotificationKind)),
});

/** @returns What one person chose, or everything on for an unknown id */
export async function loadNotificationPrefs(userId: string): Promise<NotificationPrefs> {
  if (!isObjectId(userId)) return DEFAULT_NOTIFICATION_PREFS;
  const user = await db.user.findUnique({ where: { id: userId }, select: { notificationsOff: true, mutedNotifications: true } });
  return user ? readNotificationPrefs(user) : DEFAULT_NOTIFICATION_PREFS;
}

/**
 * Shown when a rep tries to record a visit without notifications. Reps must hear about a changed
 * route the moment it happens, so recording visits is how the app makes sure they will.
 */
export const VISITS_NEED_NOTIFICATIONS =
  "Turn on notifications to record visits. Open Settings, then Notifications, and switch them on for this phone.";

/**
 * @returns Whether notifications reach this person: switched on in their settings, with at least
 *   one phone or computer signed up to receive them
 */
export async function receivesNotifications(userId: string): Promise<boolean> {
  if (!isObjectId(userId)) return false;
  const [prefs, devices] = await Promise.all([loadNotificationPrefs(userId), db.pushSubscription.count({ where: { userId } })]);
  return prefs.enabled && devices > 0;
}

/** Saves what one person chose. Kinds Rounds does not know are dropped rather than refused. */
export async function saveNotificationPrefs(userId: string, input: unknown): Promise<ActionResult<NotificationPrefs>> {
  const parsed = prefsSchema.safeParse(input);
  if (!parsed.success) return fail("Rounds could not read those notification settings. Reload and try again.", "invalid");
  const { enabled, muted } = parsed.data;
  await db.user.update({ where: { id: userId }, data: { notificationsOff: !enabled, mutedNotifications: muted } });
  return ok({ enabled, muted });
}

/**
 * @param kind - The kind of message, or undefined for one everyone gets, like an invite
 * @returns The people who want this kind of message, from those asked about
 */
export async function recipientsWanting(userIds: readonly string[], kind: NotificationKind | undefined): Promise<string[]> {
  const recipients = [...new Set(userIds)].filter(isObjectId);
  if (kind === undefined || recipients.length === 0) return recipients;
  const users = await db.user.findMany({
    where: { id: { in: recipients } },
    select: { id: true, notificationsOff: true, mutedNotifications: true },
  });
  return users.filter((user) => wantsNotification(readNotificationPrefs(user), kind)).map((user) => user.id);
}
