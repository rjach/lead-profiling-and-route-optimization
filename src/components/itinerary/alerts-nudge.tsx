"use client";

import * as React from "react";
import Link from "next/link";
import { BellRing, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { readAlertState } from "@/components/pwa/phone-alerts";

const DISMISSED_KEY = "rounds.alerts-nudge-dismissed";

/**
 * A quiet line on the rep's route asking them to turn on notifications, so a new or changed route
 * reaches them before they leave. Hidden once notifications are on, or after "Not now".
 */
export function AlertsNudge() {
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    let live = true;
    try {
      if (localStorage.getItem(DISMISSED_KEY)) return;
    } catch {
      // Storage can be blocked; the nudge then simply shows.
    }
    void readAlertState().then((state) => {
      if (live) setVisible(state === "off" || state === "needs-install");
    });
    return () => {
      live = false;
    };
  }, []);

  if (!visible) return null;
  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // Hidden for this visit at least.
    }
  };
  return (
    <div className="flex items-start gap-3 rounded-card bg-accent-subtle py-3 pr-2 pl-3.5">
      <BellRing className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-body text-fg">
          <span className="font-medium">Hear when your route changes.</span>{" "}
          <span className="text-fg-2">Turn on notifications and new routes reach your phone even when Rounds is closed.</span>
        </p>
        <Button size="sm" variant="primary" className="h-11 w-fit sm:h-7" nativeButton={false} render={<Link href="/settings?section=notifications" />}>
          Turn on notifications
        </Button>
      </div>
      <IconButton label="Not now" size="sm" onClick={dismiss} className="-mt-0.5">
        <X aria-hidden />
      </IconButton>
    </div>
  );
}
