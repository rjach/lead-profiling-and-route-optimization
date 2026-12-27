import type { MetadataRoute } from "next";
import { THEME_COLOR } from "@/components/shell/shell-config";

/**
 * The web app manifest, served at /manifest.webmanifest. It is what lets a phone install Rounds to
 * its home screen and open it full screen like an app, with no app store.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Rounds",
    short_name: "Rounds",
    description: "Your field sales route for the day: stops in order, directions, and a tap to record each visit.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: THEME_COLOR.light,
    theme_color: THEME_COLOR.light,
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Today's route", url: "/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Notifications", url: "/notifications", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
