"use server";

import type { NotificationPrefs } from "@/lib/notification-kinds";

import * as inbox from "./data/notifications";
import { notify } from "./notifications/events";
import { readVapidConfig } from "./notifications/push";
import { attempt, fail, ok, type ActionResult } from "./result";

/** The JSON a browser gives for its push subscription. */
export type PushSubscriptionJson = { endpoint: string; keys: { p256dh: string; auth: string } };

/**
 * Remember this device so the signed-in person gets push notifications on it.
 *
 * @param device - A short label for the device, such as "Android phone"
 */
export async function subscribePush(subscription: PushSubscriptionJson, device: string): Promise<ActionResult<{ id: string }>> {
  return attempt(
    "turn on notifications",
    async (user) => {
      if (!readVapidConfig()) return fail("Notifications are not set up on this server yet. Ask your admin to add the VAPID keys.", "invalid");
      return inbox.savePushSubscription(user.id, subscription, device);
    },
    "signed-in",
  );
}

/** Stop sending push notifications to this device. */
export async function unsubscribePush(endpoint: string): Promise<ActionResult<{ removed: number }>> {
  return attempt("turn off notifications", (user) => inbox.deletePushSubscription(user.id, endpoint), "signed-in");
}

/** Send the signed-in person a test message, to check their phone shows it. */
export async function sendTestNotification(): Promise<ActionResult<{ sent: true }>> {
  return attempt(
    "send a test notification",
    async (user) => {
      await notify([user.id], {
        title: "Notifications are on",
        body: user.role === "ADMIN" ? "You will hear when a rep finishes their day." : "You will hear when you get a new route or your route changes.",
        url: "/notifications",
      });
      return ok({ sent: true as const });
    },
    "signed-in",
  );
}

/**
 * Save which notifications the signed-in person wants. Applies to the inbox and every device.
 *
 * @param prefs - `enabled` false stops them all; `muted` lists the kinds turned off
 */
export async function saveNotificationSettings(prefs: NotificationPrefs): Promise<ActionResult<NotificationPrefs>> {
  return attempt("save your notification settings", (user) => inbox.saveNotificationPrefs(user.id, prefs), "signed-in");
}

/** Mark every message in the signed-in person's inbox as read. */
export async function markNotificationsRead(): Promise<ActionResult<{ count: number }>> {
  return attempt("mark the notifications as read", (user) => inbox.markAllRead(user.id), "signed-in");
}
