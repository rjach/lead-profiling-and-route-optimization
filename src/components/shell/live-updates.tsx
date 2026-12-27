"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "@/components/ui/toaster";
import { LIVE_POLL_PATH, LIVE_POLL_SECONDS, type LivePoll } from "@/lib/live";

const INBOX_PATH = "/notifications";
const POLL_MS = LIVE_POLL_SECONDS * 1_000;

/**
 * Keeps every screen current: every 10 seconds while the tab is visible it reloads the page's data
 * and toasts any inbox message that arrived since the last check. A tab coming back from the
 * background checks at once. Stops when signed out; a failed check is simply tried again.
 *
 * The WebSocket version is kept in `live-socket.tsx` for when the live service goes online.
 */
export function LiveUpdates() {
  const router = useRouter();
  const pathname = usePathname();
  // Read inside the timer, so a navigation does not restart it.
  const latest = React.useRef({ router, pathname });
  React.useEffect(() => {
    latest.current = { router, pathname };
  }, [router, pathname]);

  React.useEffect(() => {
    let since: string | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let running = false;

    const check = async () => {
      if (running || stopped || document.visibilityState !== "visible") return;
      running = true;
      try {
        const query = since ? `?since=${encodeURIComponent(since)}` : "";
        const response = await fetch(`${LIVE_POLL_PATH}${query}`, { cache: "no-store" });
        if (response.status === 401) {
          stopped = true;
          return;
        }
        if (!response.ok) return;
        const poll = (await response.json()) as LivePoll;
        const first = since === null;
        since = poll.now;
        if (first) return;
        const { router: current, pathname: here } = latest.current;
        current.refresh();
        if (here === INBOX_PATH) return;
        for (const message of poll.notifications) {
          toast(message.title, { action: { label: "Open", onClick: () => current.push(INBOX_PATH) } });
        }
      } catch {
        // Offline or a blip: the next tick tries again.
      } finally {
        running = false;
      }
    };

    const schedule = () => {
      timer = setTimeout(async () => {
        await check();
        if (!stopped) schedule();
      }, POLL_MS);
    };

    const handleVisible = () => {
      if (document.visibilityState === "visible") void check();
    };

    void check();
    schedule();
    document.addEventListener("visibilitychange", handleVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleVisible);
    };
  }, []);

  return null;
}
