/**
 * The live channel: a separate WebSocket service (`live-server/`) keeps one socket per open tab.
 * The app sends it events over HTTP; it passes them to the right people's tabs. Messages only say
 * what changed: the page then reloads its data through the normal, fully checked server path.
 *
 * The service runs apart from the app because Vercel functions cannot hold a socket open.
 * Keep these types in step with `live-server/server.ts`, which is deployed on its own.
 */

/** What a tab is told. */
export type LiveEvent =
  /** A new message in this person's inbox. `title` is shown as a toast. */
  | { type: "notification"; title: string }
  /** The team's reps or invites changed: someone joined, declined or was invited. */
  | { type: "team" };

/** Who a socket ticket is for. Checked by the live service, so tickets work nowhere else. */
export const LIVE_TICKET_AUDIENCE = "rounds:live";
export const LIVE_TICKET_ISSUER = "rounds";
/** Long enough to open a socket on a slow phone, short enough to be useless if it leaks. */
export const LIVE_TICKET_SECONDS = 60;
/** Where a signed-in tab gets its ticket. */
export const LIVE_TICKET_PATH = "/api/live/ticket";

/** What the ticket route returns. */
export type LiveTicket = { url: string; ticket: string };

/** Polling, the way tabs stay current until the socket is switched on. */
export const LIVE_POLL_PATH = "/api/live/poll";
export const LIVE_POLL_SECONDS = 10;

/** What the poll route returns: new inbox messages, oldest first, and the server's clock. */
export type LivePoll = { now: string; notifications: { id: string; title: string }[] };
