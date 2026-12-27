/**
 * Rounds live service: holds a WebSocket for every open Rounds tab and passes on the events the
 * app sends it, so a new invite or a teammate's answer shows up without a reload. It runs apart
 * from the app because Vercel functions cannot hold a socket open. It stores nothing.
 *
 *   GET  /health     200, for the host's health check
 *   POST /publish    from the app only: { userIds, event }, with "Authorization: Bearer LIVE_SECRET"
 *   WS   /?ticket=…  from browsers, with a one-minute ticket the app signs for the signed-in person
 *
 * Environment:
 *   LIVE_SECRET      Required. 32+ random characters, the same value as the app's LIVE_SECRET.
 *   ALLOWED_ORIGINS  Required. Comma-separated app origins that may open sockets,
 *                    e.g. https://rounds.vercel.app,http://localhost:3000
 *   PORT             Defaults to 3001. Most hosts set it for you.
 *
 * Node 22.18 or later runs this file as is (type stripping). Keep `LiveEvent` and the ticket
 * claims in step with src/lib/live.ts in the app.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { timingSafeEqual } from "node:crypto";
import type { Duplex } from "node:stream";

import { jwtVerify } from "jose";
import { WebSocketServer, type WebSocket } from "ws";

type LiveEvent = { type: "notification"; title: string } | { type: "team" };

const TICKET_AUDIENCE = "rounds:live";
const TICKET_ISSUER = "rounds";
const MIN_SECRET_LENGTH = 32;
/** Phones and proxies drop quiet sockets, and a dead tab never says goodbye: ping both ways. */
const HEARTBEAT_MS = 25_000;
/** An event names a handful of people; anything bigger is a mistake or an attack. */
const MAX_BODY_BYTES = 64 * 1024;
const MAX_RECIPIENTS = 500;
const MAX_TITLE_LENGTH = 200;
const OBJECT_ID = /^[a-f0-9]{24}$/i;

const rawSecret = process.env.LIVE_SECRET?.trim() ?? "";
const allowedOrigins = new Set(
  (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean),
);
const port = Number(process.env.PORT ?? 3001);

if (rawSecret.length < MIN_SECRET_LENGTH) {
  console.error(`LIVE_SECRET is missing or shorter than ${MIN_SECRET_LENGTH} characters.`);
  process.exit(1);
}
if (allowedOrigins.size === 0) {
  console.error("ALLOWED_ORIGINS is empty. Set it to the app's origin, such as https://rounds.vercel.app.");
  process.exit(1);
}
const secret = new TextEncoder().encode(rawSecret);

/** Open sockets by user ID. One person can have the app open on a phone and a laptop. */
const sockets = new Map<string, Set<WebSocket>>();

function publish(userIds: readonly string[], event: LiveEvent): number {
  const message = JSON.stringify(event);
  let sent = 0;
  for (const userId of new Set(userIds)) {
    for (const socket of sockets.get(userId) ?? []) {
      if (socket.readyState !== socket.OPEN) continue;
      socket.send(message);
      sent += 1;
    }
  }
  return sent;
}

/** Compares in constant time, so the secret cannot be guessed one character at a time. */
function isAppRequest(request: IncomingMessage): boolean {
  const given = Buffer.from(request.headers.authorization ?? "");
  const expected = Buffer.from(`Bearer ${rawSecret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("Body too large"));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

/** @returns The event and its recipients, or null when the body is not a valid publish request */
function parsePublish(text: string): { userIds: string[]; event: LiveEvent } | null {
  let body: { userIds?: unknown; event?: { type?: unknown; title?: unknown } };
  try {
    body = JSON.parse(text);
  } catch {
    return null;
  }
  const { userIds, event } = body;
  const validIds =
    Array.isArray(userIds) &&
    userIds.length <= MAX_RECIPIENTS &&
    userIds.every((id) => typeof id === "string" && OBJECT_ID.test(id));
  if (!validIds) return null;
  if (event?.type === "team") return { userIds, event: { type: "team" } };
  if (event?.type === "notification" && typeof event.title === "string") {
    return { userIds, event: { type: "notification", title: event.title.slice(0, MAX_TITLE_LENGTH) } };
  }
  return null;
}

function reply(response: ServerResponse, status: number, body: object): void {
  response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  response.end(JSON.stringify(body));
}

async function handleRequest(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const path = new URL(request.url ?? "/", "http://live").pathname;
  if (request.method === "GET" && path === "/health") return reply(response, 200, { ok: true, open: sockets.size });
  if (request.method !== "POST" || path !== "/publish") return reply(response, 404, { error: "Not found" });
  if (!isAppRequest(request)) return reply(response, 401, { error: "Wrong or missing secret" });
  const parsed = parsePublish(await readBody(request).catch(() => ""));
  if (!parsed) return reply(response, 400, { error: "Send { userIds: string[], event: LiveEvent }" });
  return reply(response, 200, { sent: publish(parsed.userIds, parsed.event) });
}

/** @returns The person the ticket was signed for, or null for a missing, forged or expired one */
async function ticketUser(request: IncomingMessage): Promise<string | null> {
  const ticket = new URL(request.url ?? "/", "http://live").searchParams.get("ticket");
  if (!ticket) return null;
  try {
    const { payload } = await jwtVerify(ticket, secret, {
      algorithms: ["HS256"],
      issuer: TICKET_ISSUER,
      audience: TICKET_AUDIENCE,
    });
    return typeof payload.sub === "string" && OBJECT_ID.test(payload.sub) ? payload.sub : null;
  } catch {
    return null;
  }
}

function refuse(socket: Duplex, status: 401 | 403): void {
  socket.end(`HTTP/1.1 ${status} ${status === 401 ? "Unauthorized" : "Forbidden"}\r\nConnection: close\r\n\r\n`);
}

function track(userId: string, socket: WebSocket): void {
  const own = sockets.get(userId) ?? new Set<WebSocket>();
  own.add(socket);
  sockets.set(userId, own);
  let alive = true;
  socket.on("pong", () => (alive = true));
  const heartbeat = setInterval(() => {
    if (!alive) return socket.terminate();
    alive = false;
    socket.ping();
  }, HEARTBEAT_MS);
  socket.on("close", () => {
    clearInterval(heartbeat);
    own.delete(socket);
    if (own.size === 0) sockets.delete(userId);
  });
  socket.on("error", () => socket.terminate());
  // Browsers only listen; anything they send is ignored.
}

const live = new WebSocketServer({ noServer: true });
const server = createServer((request, response) => {
  handleRequest(request, response).catch((error: unknown) => {
    console.error("Request failed:", error);
    if (!response.headersSent) reply(response, 500, { error: "Something went wrong" });
  });
});

server.on("upgrade", async (request: IncomingMessage, socket: Duplex, head: Buffer) => {
  // Only the app's own pages may open a socket; the ticket then says who is asking.
  const origin = request.headers.origin?.replace(/\/+$/, "");
  if (!origin || !allowedOrigins.has(origin)) return refuse(socket, 403);
  const userId = await ticketUser(request);
  if (!userId) return refuse(socket, 401);
  live.handleUpgrade(request, socket, head, (ws) => track(userId, ws));
});

server.listen(port, () => {
  console.log(`Rounds live service on port ${port}, for ${[...allowedOrigins].join(", ")}`);
});

// Hosts stop old instances with SIGTERM on every deploy: close sockets so tabs reconnect at once.
process.on("SIGTERM", () => {
  for (const socket of live.clients) socket.close(1012, "Restarting");
  server.close(() => process.exit(0));
});
