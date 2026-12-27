"use client";

import * as React from "react";
import { BellRing, CircleCheck, Compass, Download, EllipsisVertical, Globe, Share, SquarePlus, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { detectPlatform, listenForInstallPrompt, promptInstall, useInstallStore } from "./pwa-client";

type Guide = "ios" | "android";

type Step = { icon: LucideIcon; text: React.ReactNode };

const GUIDE_OPTIONS = [
  { value: "ios", label: "iPhone" },
  { value: "android", label: "Android" },
] as const;

const Strong = ({ children }: { children: React.ReactNode }) => <span className="font-medium text-fg">{children}</span>;

const STEPS: Record<Guide, Step[]> = {
  ios: [
    { icon: Compass, text: <>Open Rounds in <Strong>Safari</Strong>. Other iPhone browsers cannot add it to the home screen.</> },
    { icon: Share, text: <>Tap <Strong>Share</Strong>, the square with an arrow, at the bottom of the screen.</> },
    { icon: SquarePlus, text: <>Scroll down and tap <Strong>Add to Home Screen</Strong>, then <Strong>Add</Strong>.</> },
    { icon: BellRing, text: <>Open Rounds from the home screen, sign in, and turn on notifications.</> },
  ],
  android: [
    { icon: Globe, text: <>Open Rounds in <Strong>Chrome</Strong>.</> },
    { icon: EllipsisVertical, text: <>Tap the <Strong>menu</Strong>, the three dots at the top right.</> },
    { icon: Download, text: <>Tap <Strong>Install app</Strong> or <Strong>Add to Home screen</Strong>, then <Strong>Install</Strong>.</> },
    { icon: BellRing, text: <>Open Rounds from the home screen, sign in, and turn on notifications.</> },
  ],
};

const NOTES: Record<Guide, string> = {
  ios: "Notifications on iPhone need iOS 16.4 or later, and only work in the installed app, not in a Safari tab.",
  android: "Rounds then opens full screen from its own icon, and notifications arrive like any other app's.",
};

const noSubscription = () => () => {};
const detectedGuide = (): Guide => (detectPlatform() === "ios" ? "ios" : "android");
const serverGuide = (): Guide => "android";

/**
 * The device in use until the reader picks a tab. The server renders Android, and React swaps in
 * the real device after hydration without a mismatch.
 */
function useDetectedGuide(): [Guide, (guide: Guide) => void] {
  const detected = React.useSyncExternalStore(noSubscription, detectedGuide, serverGuide);
  const [chosen, setChosen] = React.useState<Guide | null>(null);
  return [chosen ?? detected, setChosen];
}

function InstallButton() {
  const canPrompt = useInstallStore((state) => state.prompt !== null);
  const installed = useInstallStore((state) => state.installed);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => listenForInstallPrompt(), []);

  if (installed) {
    return (
      <p role="status" className="flex items-center gap-2 text-body text-success-text">
        <CircleCheck className="size-4 shrink-0" aria-hidden />
        Rounds is installed on this device.
      </p>
    );
  }
  if (!canPrompt) return null;
  return (
    <Button
      variant="primary"
      size="lg"
      className="h-11 w-full sm:h-10 sm:w-fit"
      loading={busy}
      leadingIcon={<Download aria-hidden />}
      onClick={() => {
        setBusy(true);
        void promptInstall().finally(() => setBusy(false));
      }}
    >
      Install Rounds
    </Button>
  );
}

/**
 * How to put Rounds on a phone's home screen, for iPhone and Android. Opens on the steps for the
 * device in use, and offers a one-tap install where the browser allows it.
 */
export function InstallGuide({ className }: { className?: string }) {
  const [guide, setGuide] = useDetectedGuide();
  return (
    <div className={cn("flex flex-col gap-6", className)}>
      <SegmentedControl aria-label="Phone" options={GUIDE_OPTIONS} value={guide} onValueChange={setGuide} className="w-fit" />
      <ol aria-label={guide === "ios" ? "Steps for iPhone" : "Steps for Android"} className="flex flex-col gap-4">
        {STEPS[guide].map((step, index) => (
          <li key={`${guide}-${index}`} className="flex items-start gap-3.5">
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-control bg-surface text-fg-2 shadow-thumb">
              <step.icon className="size-4" />
            </span>
            <p className="pt-2 text-body text-fg-2">{step.text}</p>
          </li>
        ))}
      </ol>
      <p className="text-small text-fg-3">{NOTES[guide]}</p>
      <InstallButton />
    </div>
  );
}
