"use client";

import * as React from "react";
import { formatDistanceToNowStrict } from "date-fns";
import { CircleCheck, LocateFixed, MapPin, Navigation, RotateCcw, Square } from "lucide-react";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toaster";
import { OFFICE_TIME_ZONE } from "@/lib/config";
import type { JourneyPath, JourneyView, TravelMode } from "@/server/types";
import type { ItineraryStop } from "../itinerary-data";
import type { JourneyState } from "./use-journey";

/** Taller on phones, where these are pressed with a thumb while standing up. */
const PHONE_SIZE = "h-11 sm:h-9";

const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: OFFICE_TIME_ZONE });
const formatClock = (iso: string) => clock.format(new Date(iso));
const kmFormat = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/** Google Maps takes at most nine stops between the start and the destination in a link. */
const MAX_GOOGLE_WAYPOINTS = 9;
const GOOGLE_TRAVEL_MODE: Record<TravelMode, string> = { walk: "walking", drive: "driving" };

const TRAVEL_OPTIONS = [
  { value: "walk", label: "Walking" },
  { value: "drive", label: "Driving" },
] as const;

/**
 * Turn-by-turn navigation in Google Maps through the open stops in order, starting from where the
 * phone is. Google Maps then follows the rep live by itself.
 */
export function googleNavigationLink(stops: ItineraryStop[], mode: TravelMode): string | null {
  const open = stops.filter((stop) => stop.status === "PLANNED").slice(0, MAX_GOOGLE_WAYPOINTS + 1);
  const destination = open[open.length - 1];
  if (!destination) return null;
  const query = new URLSearchParams({
    api: "1",
    destination: `${destination.lead.lat},${destination.lead.lng}`,
    travelmode: GOOGLE_TRAVEL_MODE[mode],
    dir_action: "navigate",
  });
  const between = open.slice(0, -1).map(({ lead }) => `${lead.lat},${lead.lng}`);
  if (between.length > 0) query.set("waypoints", between.join("|"));
  return `https://www.google.com/maps/dir/?${query}`;
}

function TravelModeControl({ mode, onModeChange }: { mode: TravelMode; onModeChange: (mode: TravelMode) => void }) {
  return (
    <SegmentedControl
      aria-label="How you travel"
      options={TRAVEL_OPTIONS}
      value={mode}
      onValueChange={(value) => onModeChange(value as TravelMode)}
      className="w-fit"
    />
  );
}

/** The first open stop the path leads to, with its drive from where the rep is. */
function nextLeg(path: JourneyPath | null, stops: ItineraryStop[]) {
  const open = new Map(stops.filter((stop) => stop.status === "PLANNED").map((stop) => [stop.leadId, stop]));
  const leg = path?.legs.find((each) => open.has(each.leadId));
  const stop = leg ? open.get(leg.leadId) : stops.find((each) => each.status === "PLANNED");
  return stop ? { stop, leg: leg ?? null } : null;
}

function Shell({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-label="Journey" className="flex items-start gap-3 rounded-card bg-bg-subtle p-4">
      <span aria-hidden className="mt-0.5 shrink-0 text-fg-2 [&_svg]:size-5">
        {icon}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">{children}</div>
    </section>
  );
}

function ErrorLine({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="text-small text-danger-text">
      {error}
    </p>
  );
}

/** A pulsing dot while the phone's position is being followed. */
function LiveDot() {
  return (
    <span aria-hidden className="relative flex size-2.5">
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60 motion-reduce:animate-none" />
      <span className="relative inline-flex size-2.5 rounded-full bg-accent" />
    </span>
  );
}

function NextStop({ path, stops, mode }: { path: JourneyPath | null; stops: ItineraryStop[]; mode: TravelMode }) {
  const next = nextLeg(path, stops);
  if (!next) {
    return (
      <p className="flex items-center gap-2 text-body text-fg-2">
        <CircleCheck aria-hidden className="size-4 text-success-text" />
        Every stop is done. End the journey to stop sharing your location.
      </p>
    );
  }
  const { stop, leg } = next;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-body text-fg-2">
        Next: <span className="font-medium text-fg">{stop.order}. {stop.lead.name}</span>
        {leg ? (
          <>
            {", "}
            <span className="font-mono tabular-nums text-fg">{kmFormat.format(leg.km)} km</span>, about{" "}
            <span className="font-mono tabular-nums text-fg">{Math.max(1, leg.minutes)} min</span> {mode === "walk" ? "on foot" : "by road"}
          </>
        ) : (
          <span className="inline-flex items-center gap-1.5 pl-2 text-fg-3">
            <Spinner size={12} /> Working out the way
          </span>
        )}
      </p>
      <GoogleMapsButton stops={stops} mode={mode} />
    </div>
  );
}

function GoogleMapsButton({ stops, mode }: { stops: ItineraryStop[]; mode: TravelMode }) {
  const href = googleNavigationLink(stops, mode);
  if (!href) return null;
  return (
    <Button
      className={`${PHONE_SIZE} w-fit`}
      nativeButton={false}
      leadingIcon={<Navigation aria-hidden />}
      render={<a href={href} target="_blank" rel="noreferrer" aria-label="Navigate the open stops in Google Maps, opens Google Maps" />}
    >
      Navigate in Google Maps
    </Button>
  );
}

interface JourneyPanelProps {
  state: JourneyState;
  path: JourneyPath | null;
  stops: ItineraryStop[];
  mode: TravelMode;
  onModeChange: (mode: TravelMode) => void;
}

/**
 * Starting, following and ending the rep's day on the road. The route then begins where the rep
 * is, not at the office, and picks up from their new position after the app was closed.
 */
export function JourneyPanel({ state, path, stops, mode, onModeChange }: JourneyPanelProps) {
  const { journey, phase, error, start, end } = state;
  const [confirmingEnd, setConfirmingEnd] = React.useState(false);

  const confirmEnd = async () => {
    if (await end()) toast.success("Journey ended");
  };

  if (phase === "tracking") {
    return (
      <Shell icon={<LocateFixed />}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-body font-medium text-fg">
            <LiveDot />
            Journey on
            <span className="font-normal text-fg-3">
              since <span className="font-mono tabular-nums">{journey ? formatClock(journey.startedAt) : ""}</span>
            </span>
          </p>
        </div>
        <TravelModeControl mode={mode} onModeChange={onModeChange} />
        <NextStop path={path} stops={stops} mode={mode} />
        <p className="text-small text-fg-3">
          The map follows you as you move. Google Maps keeps its own live directions; come back to Rounds to mark each visit. If
          Rounds closes, open it again and the journey carries on from where you are.
        </p>
        <ErrorLine error={error} />
        <Button variant="danger-ghost" className={`${PHONE_SIZE} w-fit`} leadingIcon={<Square aria-hidden />} onClick={() => setConfirmingEnd(true)}>
          End journey
        </Button>
        <AlertDialog
          open={confirmingEnd}
          onOpenChange={setConfirmingEnd}
          title="End today's journey?"
          description="Rounds stops following your location. Your visits stay as recorded, and you can start the journey again later today."
          confirmLabel="End journey"
          onConfirm={confirmEnd}
        />
      </Shell>
    );
  }

  if (phase === "locating") {
    return (
      <Shell icon={<Spinner size={18} />}>
        <p className="text-body font-medium text-fg">Finding where you are</p>
        <p className="text-small text-fg-3">If your phone asks, allow Rounds to use your location.</p>
      </Shell>
    );
  }

  if (phase === "paused" && journey) {
    return (
      <Shell icon={<MapPin />}>
        <div className="flex flex-col gap-1">
          <p className="text-body font-medium text-fg">Your journey is still on</p>
          <p className="text-body text-fg-2">
            Last position {formatDistanceToNowStrict(new Date(journey.lastSeenAt), { addSuffix: true })}. Resume, and the route
            continues from where you are now.
          </p>
        </div>
        <ErrorLine error={error} />
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" className={PHONE_SIZE} leadingIcon={<RotateCcw aria-hidden />} onClick={() => void start()}>
            Resume journey
          </Button>
          <Button variant="ghost" className={PHONE_SIZE} onClick={() => setConfirmingEnd(true)}>
            End journey
          </Button>
        </div>
        <AlertDialog
          open={confirmingEnd}
          onOpenChange={setConfirmingEnd}
          title="End today's journey?"
          description="Your visits stay as recorded, and you can start the journey again later today."
          confirmLabel="End journey"
          onConfirm={confirmEnd}
        />
      </Shell>
    );
  }

  if (phase === "ended" && journey) {
    return (
      <Shell icon={<CircleCheck />}>
        <p className="text-body text-fg-2">
          <span className="font-medium text-fg">Journey ended</span> at{" "}
          <span className="font-mono tabular-nums">{journey.endedAt ? formatClock(journey.endedAt) : ""}</span>. Start again to
          pick up the open stops from where you are.
        </p>
        <ErrorLine error={error} />
        <Button className={`${PHONE_SIZE} w-fit`} leadingIcon={<Navigation aria-hidden />} onClick={() => void start()}>
          Start again
        </Button>
      </Shell>
    );
  }

  return (
    <Shell icon={<Navigation />}>
      <div className="flex flex-col gap-1">
        <p className="text-body font-medium text-fg">Start from where you are</p>
        <p className="text-body text-fg-2">
          Your route begins at your current location instead of the office. Rounds follows your location only while the
          journey is on.
        </p>
      </div>
      <TravelModeControl mode={mode} onModeChange={onModeChange} />
      <ErrorLine error={error} />
      <Button variant="primary" className={`${PHONE_SIZE} w-fit`} leadingIcon={<Navigation aria-hidden />} onClick={() => void start()}>
        Start journey
      </Button>
    </Shell>
  );
}

/** What an admin sees of a rep's journey: whether they are out and where they were last. */
export function JourneyStatusLine({ journey, repName }: { journey: JourneyView | null; repName: string }) {
  if (!journey) return null;
  const lastSeen = formatDistanceToNowStrict(new Date(journey.lastSeenAt), { addSuffix: true });
  return (
    <p className="flex items-center gap-2 rounded-card bg-bg-subtle px-4 py-3 text-body text-fg-2">
      {journey.status === "ACTIVE" ? <LiveDot /> : <CircleCheck aria-hidden className="size-4 text-fg-3" />}
      {journey.status === "ACTIVE" ? (
        <span>
          <span className="font-medium text-fg">{repName} is on the road.</span> Last position {lastSeen}.
        </span>
      ) : (
        <span>
          Journey ended at <span className="font-mono tabular-nums">{journey.endedAt ? formatClock(journey.endedAt) : ""}</span>.
        </span>
      )}
    </p>
  );
}
