import webpush, { WebPushError } from "web-push";

import type { NotificationMessage, StoredSubscription } from "../data/notifications";

/**
 * Web push settings, read from the environment.
 *
 * NEXT_PUBLIC_VAPID_PUBLIC_KEY  The public half, also built into the page so browsers can subscribe.
 * VAPID_PRIVATE_KEY             The private half. Never sent to the browser.
 * VAPID_SUBJECT                 How a push service can reach whoever runs Rounds: "mailto:" or an https URL.
 *
 * Generate the pair once with `npx web-push generate-vapid-keys`.
 */
type VapidConfig = { publicKey: string; privateKey: string; subject: string };

/** A message stays queued this long for a phone that is off, then is dropped as stale. */
const TTL_SECONDS = 60 * 60 * 24;
const SEND_TIMEOUT_MS = 10_000;
/** The push service answers these when a subscription has ended for good. */
const GONE_STATUSES = new Set([404, 410]);

let warnedMissing = false;

/** @returns The VAPID keys, or null when push is not set up on this server */
export function readVapidConfig(): VapidConfig | null {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim();
  if (!publicKey || !privateKey || !subject) return null;
  return { publicKey, privateKey, subject };
}

/** What the service worker receives. Kept small: push payloads are capped at about 4 KB. */
export function toPushPayload(message: NotificationMessage, tag?: string): string {
  return JSON.stringify({ title: message.title, body: message.body, url: message.url ?? "/", tag });
}

/**
 * Sends one message to every device. Delivery is best effort: a failure is logged and the inbox
 * copy still holds the message.
 *
 * @returns Endpoints the push service says no longer exist, for the caller to delete
 */
export async function sendPush(
  subscriptions: readonly StoredSubscription[],
  message: NotificationMessage,
  tag?: string,
): Promise<string[]> {
  if (subscriptions.length === 0) return [];
  const vapid = readVapidConfig();
  if (!vapid) {
    if (!warnedMissing) console.warn("Push notifications are off: set the VAPID keys in .env to turn them on.");
    warnedMissing = true;
    return [];
  }
  const payload = toPushPayload(message, tag);
  const options = {
    vapidDetails: vapid,
    TTL: TTL_SECONDS,
    urgency: "normal" as const,
    timeout: SEND_TIMEOUT_MS,
  };
  const results = await Promise.allSettled(
    subscriptions.map((sub) =>
      webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, options),
    ),
  );
  const gone: string[] = [];
  results.forEach((result, index) => {
    if (result.status === "fulfilled") return;
    const error = result.reason;
    if (error instanceof WebPushError && GONE_STATUSES.has(error.statusCode)) {
      gone.push(subscriptions[index].endpoint);
      return;
    }
    console.error(`Push to ${new URL(subscriptions[index].endpoint).host} failed:`, error);
  });
  return gone;
}
