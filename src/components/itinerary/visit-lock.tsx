"use client";

import * as React from "react";
import Link from "next/link";
import { BellOff } from "lucide-react";
import { readAlertState, type AlertState } from "@/components/pwa/phone-alerts";
import { Button } from "@/components/ui/button";
import { NOTIFICATION_SETTINGS_HREF } from "@/components/shell/nav";

/**
 * Whether the rep may record visits. Reps must hear about a changed route the moment it happens,
 * so recording visits needs notifications on, in their settings and on this device.
 */
export type VisitLock =
  | { status: "checking" }
  | { status: "open" }
  | { status: "locked"; title: string; body: string };

const OPEN: VisitLock = { status: "open" };

const SWITCHED_OFF: VisitLock = {
  status: "locked",
  title: "Turn on notifications to record visits",
  body: "Notifications are switched off in your settings. Switch them on, and route changes reach this phone even when Rounds is closed.",
};

const LOCKED_BY_DEVICE: Partial<Record<AlertState, VisitLock>> = {
  off: {
    status: "locked",
    title: "Turn on notifications to record visits",
    body: "Route changes have to reach this phone even when Rounds is closed. Switch notifications on for this device in Settings.",
  },
  "needs-install": {
    status: "locked",
    title: "Add Rounds to your home screen to record visits",
    body: "iPhone only sends notifications to installed apps. Install Rounds, open it from its icon, then turn on notifications.",
  },
  denied: {
    status: "locked",
    title: "Allow notifications to record visits",
    body: "Notifications are blocked for Rounds on this phone. Allow them in the browser or phone settings, then reload.",
  },
  unsupported: {
    status: "locked",
    title: "This browser cannot record visits",
    body: "Recording visits needs notifications, which this browser cannot show. Open Rounds in Chrome on Android, or install it on iPhone.",
  },
};

/** @returns The lock for a device state and the rep's own switch. A server with no push keys never locks. */
export function lockFor(device: AlertState, notificationsOn: boolean): VisitLock {
  if (device === "checking") return { status: "checking" };
  if (device === "unconfigured") return OPEN;
  if (!notificationsOn) return SWITCHED_OFF;
  return LOCKED_BY_DEVICE[device] ?? OPEN;
}

/**
 * Reads this device's notification state, and reads it again whenever the rep comes back to the
 * page, so turning notifications on in Settings unlocks the route without a reload.
 *
 * @param active - False for admins, who are never locked
 * @param notificationsOn - The rep's own notification switch, from the server
 */
export function useVisitLock(active: boolean, notificationsOn: boolean): VisitLock {
  const [device, setDevice] = React.useState<AlertState>("checking");

  React.useEffect(() => {
    if (!active) return;
    let live = true;
    const read = () => void readAlertState().then((state) => live && setDevice(state));
    const onVisible = () => {
      if (document.visibilityState === "visible") read();
    };
    read();
    window.addEventListener("focus", read);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      live = false;
      window.removeEventListener("focus", read);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [active]);

  return active ? lockFor(device, notificationsOn) : OPEN;
}

export const VisitLockContext = React.createContext<VisitLock>(OPEN);

/** Above the day: why visits cannot be recorded yet, and the way to fix it. */
export function VisitLockBanner({ lock }: { lock: VisitLock }) {
  if (lock.status !== "locked") return null;
  return (
    <div role="status" className="flex items-start gap-3 rounded-card bg-warning-subtle px-3.5 py-3">
      <BellOff className="mt-0.5 size-4 shrink-0 text-warning-text" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-body text-fg">
          <span className="font-medium">{lock.title}.</span> <span className="text-fg-2">{lock.body}</span>
        </p>
        <Button size="sm" variant="primary" className="h-11 w-fit sm:h-7" nativeButton={false} render={<Link href={NOTIFICATION_SETTINGS_HREF} />}>
          Turn on notifications
        </Button>
      </div>
    </div>
  );
}
