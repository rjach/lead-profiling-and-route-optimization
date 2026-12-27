"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "@/components/ui/toaster";
import { LIVE_TICKET_PATH, type LiveEvent, type LiveTicket } from "@/lib/live";

const INBOX_PATH = "/notifications";
/** Waits between reconnects: quick after a blip, slow when the server has no live channel. */
const FIRST_RETRY_MS = 1_000;
const MAX_RETRY_MS = 60_000;

/** Signed out (401) or no live service on this server (404): retrying will not help. */
const GIVE_UP_STATUSES = new Set([401, 403, 404]);

type TicketResult = { kind: "ticket"; url: string } | { kind: "give-up" } | { kind: "retry" };

/** Asks the app for a one-minute ticket, since the live service is on another domain. */
async function fetchTicket(): Promise<TicketResult> {
  try {
    const response = await fetch(LIVE_TICKET_PATH, { cache: "no-store" });
    if (GIVE_UP_STATUSES.has(response.status)) return { kind: "give-up" };
    if (!response.ok) return { kind: "retry" };
    const { url, ticket } = (await response.json()) as LiveTicket;
    return { kind: "ticket", url: `${url}/?ticket=${encodeURIComponent(ticket)}` };
  } catch {
    return { kind: "retry" };
  }
}

function parse(data: unknown): LiveEvent | null {
  if (typeof data !== "string") return null;
  try {
    const event = JSON.parse(data) as Partial<LiveEvent>;
    return event.type === "notification" || event.type === "team" ? (event as LiveEvent) : null;
  } catch {
    return null;
  }
}

/**
 * Keeps one WebSocket open to the live service while the app is, and reloads the page's data when
 * it says something changed: a new notification, or someone joining or leaving the team.
 * Reconnects with a growing wait, with a fresh ticket each time, and catches up on reconnect,
 * since events sent while offline are not replayed. Does nothing when the live service is off.
 */
export function LiveSocket() {
  const router = useRouter();
  const pathname = usePathname();
  // Read inside the socket callbacks, so a navigation does not reopen the socket.
  const latest = React.useRef({ router, pathname });
  React.useEffect(() => {
    latest.current = { router, pathname };
  }, [router, pathname]);

  React.useEffect(() => {
    let socket: WebSocket | null = null;
    let retryMs = FIRST_RETRY_MS;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let wasOpen = false;
    let stopped = false;
    let connecting = false;

    const handle = (event: LiveEvent) => {
      const { router: current, pathname: here } = latest.current;
      current.refresh();
      if (event.type !== "notification" || here === INBOX_PATH) return;
      toast(event.title, { action: { label: "Open", onClick: () => current.push(INBOX_PATH) } });
    };

    const retryLater = () => {
      if (stopped) return;
      retryTimer = setTimeout(connect, retryMs);
      retryMs = Math.min(retryMs * 2, MAX_RETRY_MS);
    };

    const connect = async () => {
      if (stopped || connecting) return;
      connecting = true;
      const result = await fetchTicket();
      connecting = false;
      if (stopped) return;
      if (result.kind === "give-up") {
        stopped = true;
        return;
      }
      if (result.kind === "retry") return retryLater();
      socket = new WebSocket(result.url);
      socket.onopen = () => {
        retryMs = FIRST_RETRY_MS;
        if (wasOpen) latest.current.router.refresh();
        wasOpen = true;
      };
      socket.onmessage = (message) => {
        const event = parse(message.data);
        if (event) handle(event);
      };
      socket.onclose = retryLater;
    };

    // A phone back from sleep reconnects at once instead of waiting out the backoff.
    const handleVisible = () => {
      if (stopped || document.visibilityState !== "visible") return;
      if (socket?.readyState === WebSocket.OPEN || socket?.readyState === WebSocket.CONNECTING) return;
      clearTimeout(retryTimer);
      retryMs = FIRST_RETRY_MS;
      void connect();
    };

    void connect();
    document.addEventListener("visibilitychange", handleVisible);
    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      document.removeEventListener("visibilitychange", handleVisible);
      if (socket) socket.onclose = null;
      socket?.close();
    };
  }, []);

  return null;
}
