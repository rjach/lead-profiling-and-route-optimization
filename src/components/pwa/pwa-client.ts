"use client";

import { create } from "zustand";

/** Browser-side helpers for installing Rounds and receiving push notifications. */

const SERVICE_WORKER_URL = "/sw.js";

let registration: Promise<ServiceWorkerRegistration | null> | null = null;

/** Registers the service worker once per page load. Null where the browser has none. */
export function getServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return Promise.resolve(null);
  registration ??= navigator.serviceWorker
    .register(SERVICE_WORKER_URL, { scope: "/", updateViaCache: "none" })
    .catch((error: unknown) => {
      console.warn("The service worker did not register, so notifications are off on this device:", error);
      return null;
    });
  return registration;
}

export type Platform = "ios" | "android" | "desktop";

/** A guess at the device, used only to show the right install steps first. */
export function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "desktop";
  const agent = navigator.userAgent;
  // iPadOS reports itself as a Mac; touch support gives it away.
  const isIpad = /Macintosh/.test(agent) && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/.test(agent) || isIpad) return "ios";
  if (/Android/.test(agent)) return "android";
  return "desktop";
}

/** Whether the page is running as the installed app rather than in a browser tab. */
export function isInstalledApp(): boolean {
  if (typeof window === "undefined") return false;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia("(display-mode: standalone)").matches;
}

export function isPushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** A short label for the settings list, e.g. "iPhone" or "Android phone". */
export function deviceLabel(): string {
  const platform = detectPlatform();
  if (platform === "ios") return /iPhone|iPod/.test(navigator.userAgent) ? "iPhone" : "iPad";
  if (platform === "android") return "Android phone";
  return "Computer";
}

/** The public VAPID key in the byte form `pushManager.subscribe` wants. */
export function vapidKeyBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

/** The install prompt Chrome and Edge offer, which a page may show from its own button. */
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

interface InstallState {
  /** Set while the browser allows a one-tap install. Never set on iPhone, where install is manual. */
  prompt: InstallPromptEvent | null;
  installed: boolean;
}

export const useInstallStore = create<InstallState>(() => ({ prompt: null, installed: false }));

let listening = false;

/**
 * Starts listening for the browser's install offer. The event fires once, early, so this runs as soon
 * as any page that might show an install button mounts.
 */
export function listenForInstallPrompt(): void {
  if (listening || typeof window === "undefined") return;
  listening = true;
  useInstallStore.setState({ installed: isInstalledApp() });
  window.addEventListener("beforeinstallprompt", (event) => {
    // Keeps the browser's own mini bar away; the page offers its own button instead.
    event.preventDefault();
    useInstallStore.setState({ prompt: event as InstallPromptEvent });
  });
  window.addEventListener("appinstalled", () => useInstallStore.setState({ prompt: null, installed: true }));
}

/**
 * Shows the browser's install dialog.
 *
 * @returns True when the person installed the app
 */
export async function promptInstall(): Promise<boolean> {
  const { prompt } = useInstallStore.getState();
  if (!prompt) return false;
  await prompt.prompt();
  const { outcome } = await prompt.userChoice;
  // The offer can only be used once.
  useInstallStore.setState({ prompt: null, installed: outcome === "accepted" });
  return outcome === "accepted";
}
