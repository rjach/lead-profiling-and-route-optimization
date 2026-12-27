import { SignJWT } from "jose";

import { LIVE_TICKET_AUDIENCE, LIVE_TICKET_ISSUER, LIVE_TICKET_SECONDS, type LiveEvent } from "@/lib/live";

/** A slow live service must never hold up the work that triggered the event. */
const PUBLISH_TIMEOUT_MS = 3_000;
const MIN_SECRET_LENGTH = 32;

/**
 * The live service settings, read from the environment. Both are needed, or live updates are off.
 *
 *   LIVE_SERVER_URL   The service's base URL, e.g. https://rounds-live.up.railway.app
 *   LIVE_SECRET       32+ random characters, the same value set on the service
 */
export function readLiveConfig(): { url: string; secret: Uint8Array; rawSecret: string } | null {
  const url = process.env.LIVE_SERVER_URL?.trim().replace(/\/+$/, "");
  const rawSecret = process.env.LIVE_SECRET?.trim() ?? "";
  if (!url || rawSecret.length < MIN_SECRET_LENGTH) return null;
  return { url, secret: new TextEncoder().encode(rawSecret), rawSecret };
}

/** @returns The socket address browsers connect to: the service URL with ws or wss */
export function liveSocketUrl(serviceUrl: string): string {
  return serviceUrl.replace(/^http/, "ws");
}

/**
 * Signs a short ticket that lets this person open a socket on the live service. Browsers cannot
 * send the session cookie there, since the service is on another domain.
 */
export async function signLiveTicket(userId: string, secret: Uint8Array): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(userId)
    .setIssuer(LIVE_TICKET_ISSUER)
    .setAudience(LIVE_TICKET_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${LIVE_TICKET_SECONDS}s`)
    .sign(secret);
}

/**
 * Sends an event to every open tab of these people. Does nothing when the live service is not
 * set up: tabs then catch up on their next load. Never throws; failures are only logged.
 */
export async function publishLive(userIds: readonly string[], event: LiveEvent): Promise<void> {
  const config = readLiveConfig();
  const recipients = [...new Set(userIds)];
  if (!config || recipients.length === 0) return;
  try {
    const response = await fetch(`${config.url}/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.rawSecret}` },
      body: JSON.stringify({ userIds: recipients, event }),
      cache: "no-store",
      signal: AbortSignal.timeout(PUBLISH_TIMEOUT_MS),
    });
    if (!response.ok) console.error(`The live service refused an update with HTTP ${response.status}.`);
  } catch (error) {
    // A live ping is a nicety: the change itself is already saved.
    console.error("Could not reach the live service:", error);
  }
}
