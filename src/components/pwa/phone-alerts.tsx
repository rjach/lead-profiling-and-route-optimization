"use client";

import * as React from "react";
import { BellOff, BellRing, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { sendTestNotification, subscribePush, unsubscribePush, type PushSubscriptionJson } from "@/server/notification-actions";
import { detectPlatform, deviceLabel, getServiceWorker, isInstalledApp, isPushSupported, vapidKeyBytes } from "./pwa-client";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const UNREACHABLE = "We could not reach the server. Check your connection and try again.";

export type AlertState =
  | "checking"
  | "needs-install"
  | "unsupported"
  | "unconfigured"
  | "denied"
  | "off"
  | "on";

async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await getServiceWorker();
  return registration ? registration.pushManager.getSubscription() : null;
}

/** Where this device stands on push notifications. */
export async function readAlertState(): Promise<AlertState> {
  if (!isPushSupported()) return detectPlatform() === "ios" && !isInstalledApp() ? "needs-install" : "unsupported";
  if (!VAPID_PUBLIC_KEY) return "unconfigured";
  if (Notification.permission === "denied") return "denied";
  return (await currentSubscription()) ? "on" : "off";
}

/** Asks for permission, subscribes this device and tells the server. Throws a sentence on failure. */
async function turnOn(): Promise<void> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("denied");
  const registration = await getServiceWorker();
  if (!registration) throw new Error("This browser could not start the notification service. Reload and try again.");
  await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidKeyBytes(VAPID_PUBLIC_KEY) }));
  const result = await subscribePush(subscription.toJSON() as PushSubscriptionJson, deviceLabel()).catch(() => null);
  if (!result?.ok) {
    // Without the server copy nothing would ever arrive, so the device subscription is dropped too.
    await subscription.unsubscribe().catch(() => undefined);
    throw new Error(result?.error ?? UNREACHABLE);
  }
}

async function turnOff(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await unsubscribePush(subscription.endpoint).catch(() => null);
  await subscription.unsubscribe();
}

const STATE_COPY: Record<Exclude<AlertState, "checking">, { title: string; body: string }> = {
  "needs-install": {
    title: "Add Rounds to your home screen first",
    body: "iPhone only sends notifications to installed apps. Follow the steps below, then open Rounds from its icon and come back here.",
  },
  unsupported: {
    title: "This browser cannot show notifications",
    body: "Open Rounds in Chrome on Android, Safari on iPhone (installed to the home screen), or a desktop browser.",
  },
  unconfigured: {
    title: "Notifications are not set up yet",
    body: "The server has no VAPID keys. An admin adds them to the server settings, then notifications can be turned on.",
  },
  denied: {
    title: "Notifications are blocked",
    body: "Rounds was told not to show notifications on this device. Allow them for this site in the browser or phone settings, then reload.",
  },
  off: {
    title: "Notifications are off on this device",
    body: "Turn them on to hear about new routes, changed routes and follow-ups, even when Rounds is closed.",
  },
  on: {
    title: "Notifications are on for this device",
    body: "Each phone or computer is set up on its own. Turn them on wherever you use Rounds.",
  },
};

/** Turns push notifications on or off for this device, and explains why when it cannot. */
export function PhoneAlerts({ className }: { className?: string }) {
  const [state, setState] = React.useState<AlertState>("checking");
  const [busy, setBusy] = React.useState<"on" | "off" | "test" | null>(null);

  React.useEffect(() => {
    let live = true;
    void readAlertState().then((next) => live && setState(next));
    return () => {
      live = false;
    };
  }, []);

  const run = async (kind: "on" | "off" | "test") => {
    setBusy(kind);
    try {
      if (kind === "on") {
        await turnOn();
        toast.success("Notifications are on");
      } else if (kind === "off") {
        await turnOff();
        toast.success("Notifications are off on this device");
      } else {
        const result = await sendTestNotification().catch(() => null);
        if (!result?.ok) throw new Error(result?.error ?? UNREACHABLE);
        toast.success("Test sent", { description: "It should appear in a few seconds." });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : UNREACHABLE;
      if (message !== "denied") toast.error("That did not work", { description: message });
    } finally {
      setBusy(null);
      setState(await readAlertState());
    }
  };

  if (state === "checking") {
    return (
      <div className={cn("flex flex-col gap-3", className)} aria-busy>
        <Skeleton className="h-5 w-56" />
        <Skeleton className="h-4 w-full max-w-md" />
        <Skeleton className="h-10 w-48" />
      </div>
    );
  }

  const copy = STATE_COPY[state];
  const Icon = state === "on" ? CircleCheck : state === "off" ? BellRing : BellOff;
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex items-start gap-3">
        <Icon className={cn("mt-0.5 size-5 shrink-0", state === "on" ? "text-success-text" : "text-fg-3")} aria-hidden />
        <div className="flex flex-col gap-1" role="status">
          <p className="text-title font-semibold text-fg">{copy.title}</p>
          <p className="max-w-[60ch] text-body text-fg-2">{copy.body}</p>
        </div>
      </div>
      {state === "off" ? (
        <Button variant="primary" size="lg" className="h-11 w-full sm:h-10 sm:w-fit" loading={busy === "on"} onClick={() => void run("on")}>
          Turn on notifications
        </Button>
      ) : null}
      {state === "on" ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button size="lg" className="h-11 sm:h-10" loading={busy === "test"} disabled={busy !== null} onClick={() => void run("test")}>
            Send a test notification
          </Button>
          <Button variant="ghost" size="lg" className="h-11 sm:h-10" loading={busy === "off"} disabled={busy !== null} onClick={() => void run("off")}>
            Turn off on this device
          </Button>
        </div>
      ) : null}
    </div>
  );
}
