"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { getServiceWorker, listenForInstallPrompt } from "@/components/pwa/pwa-client";

/**
 * Registers the service worker for the signed-in app and refreshes the page when a push arrives, so
 * the unread count and the rep's route are current without a manual reload.
 */
export function ServiceWorkerBridge() {
  const router = useRouter();
  React.useEffect(() => {
    listenForInstallPrompt();
    void getServiceWorker();
    if (!("serviceWorker" in navigator)) return;
    const handleMessage = (event: MessageEvent) => {
      if ((event.data as { type?: string } | null)?.type === "rounds:push") router.refresh();
    };
    navigator.serviceWorker.addEventListener("message", handleMessage);
    return () => navigator.serviceWorker.removeEventListener("message", handleMessage);
  }, [router]);
  return null;
}
