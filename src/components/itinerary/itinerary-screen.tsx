"use client";

import * as React from "react";
import { MotionConfig } from "motion/react";
import { FollowUpList } from "@/components/follow-ups/follow-up-list";
import { useFollowUps } from "@/components/follow-ups/follow-ups-context";
import { PageContent, PageHeader } from "@/components/shell";
import { RouteSketch } from "@/components/shell/empty-visuals";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { OFFICE_TIME_ZONE } from "@/lib/config";
import type { Day, JourneyView } from "@/server/types";
import { DayMap, type DayMapJourney } from "./day-map";
import { DaySummary } from "./day-summary";
import { DaySwitcher } from "./day-switcher";
import { DayTimeline, stopElementId } from "./day-timeline";
import type { Itinerary, ItineraryDay } from "./itinerary-data";
import { formatLongDay } from "./itinerary-format";
import { DAY_BAR_CLASS, DAY_GRID_CLASS, DAY_MAP_CLASS } from "./itinerary-layout";
import { AlertsNudge } from "./alerts-nudge";
import { JourneyPanel, JourneyStatusLine } from "./journey/journey-panel";
import { useJourney, type JourneyState } from "./journey/use-journey";
import { useJourneyPath } from "./journey/use-journey-path";
import { useVisitLock, VisitLockBanner, VisitLockContext } from "./visit-lock";
import { useLiveJourney } from "./journey/use-live-journey";
import { useTravelMode } from "./journey/use-travel-mode";
import { OutboxBanner } from "./outbox-banner";
import { useStopOutcomes } from "./use-stop-outcomes";

/** Keeps the day in the address, so a reload or a shared link opens the same day. */
function rememberDay(date: Day): void {
  const url = new URL(window.location.href);
  url.searchParams.set("date", date);
  window.history.replaceState(null, "", url);
}

/** The map counts as out of sight when less than this is left under the header and the day bar. */
const MAP_VISIBLE_BELOW_PX = 240;

function scrollTo(element: HTMLElement | null): void {
  const isReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element?.scrollIntoView({ behavior: isReduced ? "auto" : "smooth", block: "start" });
}

function EmptyDay({ days, date, onPick }: { days: ItineraryDay[]; date: Day; onPick: (date: Day) => void }) {
  const busyDays = days.filter((day) => day.stops.length > 0);
  // The next day with stops, or the last one when the rest of the plan is empty.
  const next = busyDays.find((day) => day.date > date) ?? busyDays[busyDays.length - 1];
  return (
    <EmptyState
      className="pt-4"
      visual={<RouteSketch />}
      title="No visits on this day"
      description={
        next
          ? "Nothing is planned for you here. Your other days still have stops."
          : "This plan has no stops for you yet. Ask your admin to plan it again."
      }
      action={
        next ? (
          <Button variant="primary" size="lg" className="h-11 sm:h-10" onClick={() => onPick(next.date)}>
            Go to {formatLongDay(next.date)}
          </Button>
        ) : undefined
      }
    />
  );
}

interface ItineraryScreenProps {
  itinerary: Itinerary;
  today: Day;
  startDate: Day;
  /**
   * `admin` names the rep and links back to the plan. `rep` is the field rep's own home: their day
   * under "My route", no links into admin screens, and a nudge to turn on notifications.
   */
  view?: "admin" | "rep";
  /** The rep's journeys on this plan's days, keyed by day. */
  journeys?: Record<Day, JourneyView>;
  /** The rep's own notification switch. Visits can be recorded only with it on. */
  notificationsOn?: boolean;
}

const NO_JOURNEYS: Record<Day, JourneyView> = {};

const lastSeenClock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: OFFICE_TIME_ZONE });

/** What the map shows of the journey on the day in view. */
function mapJourney(
  view: "admin" | "rep",
  isToday: boolean,
  live: JourneyState,
  path: ReturnType<typeof useJourneyPath>,
  stored: JourneyView | undefined,
  repName: string,
): DayMapJourney | null {
  if (view === "rep" && isToday) {
    const you = live.position ? { lat: live.position.lat, lng: live.position.lng, label: "You are here" } : null;
    return { you, trail: live.trail, path, live: live.phase === "tracking" };
  }
  if (!stored) return null;
  const you =
    stored.status === "ACTIVE"
      ? { ...stored.lastPoint, label: `${repName}, last position at ${lastSeenClock.format(new Date(stored.lastSeenAt))}` }
      : null;
  return { you, trail: stored.trail, path: null, live: false };
}

/** The rep's follow-ups for a day. Today also collects the ones that were missed. */
function useFollowUpsOn(repId: string, date: Day, today: Day) {
  return useFollowUps().filter(
    ({ rep, dueDate }) => rep.id === repId && (dueDate === date || (date === today && dueDate < today)),
  );
}

/** One rep's route, a day at a time. */
export function ItineraryScreen({
  itinerary,
  today,
  startDate,
  view = "admin",
  journeys = NO_JOURNEYS,
  notificationsOn = true,
}: ItineraryScreenProps) {
  const [date, setDate] = React.useState(startDate);
  const [selectedLeadId, setSelectedLeadId] = React.useState<string | null>(null);
  const { days, recordOutcome, saveNote, saveSale, outbox } = useStopOutcomes(itinerary.days);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const mapRef = React.useRef<HTMLDivElement>(null);
  const panelId = React.useId();
  const day = days.find((each) => each.date === date) ?? days[0];
  const followUps = useFollowUpsOn(itinerary.rep.id, day?.date ?? date, today);

  // The journey belongs to today, whichever day is in view, so it keeps running while the rep looks ahead.
  const todayRoute = days.find((each) => each.date === today);
  const canTravel = view === "rep" && Boolean(todayRoute?.routeDayId) && (todayRoute?.stops.length ?? 0) > 0;
  const journey = useJourney({ repId: itinerary.rep.id, date: today, initial: journeys[today] ?? null, canTravel });
  const openKey = (todayRoute?.stops ?? []).filter((stop) => stop.status === "PLANNED").map((stop) => stop.leadId).join(",");
  const [travelMode, setTravelMode] = useTravelMode(itinerary.travelMode);
  const journeyPath = useJourneyPath(todayRoute?.routeDayId ?? null, journey.position, openKey, travelMode);
  // An admin watching today sees the rep's dot move as the phone reports in.
  const liveJourneys = useLiveJourney(itinerary.rep.id, today, journeys, view === "admin");
  const visitLock = useVisitLock(view === "rep", notificationsOn);

  const pickDay = (next: Day) => {
    setDate(next);
    setSelectedLeadId(null);
    rememberDay(next);
    contentRef.current?.scrollTo({ top: 0 });
  };

  const selectFromMap = React.useCallback((leadId: string) => {
    setSelectedLeadId(leadId);
    scrollTo(document.getElementById(stopElementId(leadId)));
  }, []);

  const selectFromTimeline = (leadId: string) => {
    setSelectedLeadId(leadId);
    // On a phone the map has usually scrolled away; beside the timeline it is always in view.
    const map = mapRef.current;
    if (map && map.getBoundingClientRect().bottom < MAP_VISIBLE_BELOW_PX) scrollTo(map);
  };

  if (!day) return null;
  const { routeDayId } = day;
  const isToday = day.date === today;
  const dayJourney = mapJourney(view, isToday, journey, journeyPath, liveJourneys[day.date], itinerary.rep.name);
  return (
    <VisitLockContext value={visitLock}>
      <MotionConfig reducedMotion="user">
        {view === "rep" ? (
          <PageHeader title="My route" meta={<span className="truncate">{itinerary.planName}</span>} />
        ) : (
          <PageHeader
            title={itinerary.rep.name}
            breadcrumb={[
              { label: "Plans", href: "/plans" },
              { label: itinerary.planName, href: `/plans/${itinerary.planId}` },
            ]}
          />
        )}
        <PageContent ref={contentRef} className="p-0 md:px-0">
          <div className={DAY_BAR_CLASS}>
            <DaySwitcher days={days} value={day.date} today={today} panelId={panelId} onValueChange={pickDay} />
          </div>
          <div id={panelId} role="tabpanel" aria-label={formatLongDay(day.date)} className={DAY_GRID_CLASS}>
            <div className="flex flex-col gap-5">
              <OutboxBanner outbox={outbox} />
              {view === "rep" && visitLock.status === "locked" ? <VisitLockBanner lock={visitLock} /> : null}
              {view === "rep" && visitLock.status !== "locked" ? <AlertsNudge /> : null}
              <DaySummary day={day} isToday={isToday} />
              {canTravel && isToday ? <JourneyPanel state={journey} path={journeyPath} stops={day.stops} mode={travelMode} office={itinerary.office} onModeChange={setTravelMode} /> : null}
              {view === "admin" ? <JourneyStatusLine journey={liveJourneys[day.date] ?? null} repName={itinerary.rep.name} /> : null}
              <FollowUpList followUps={followUps} today={today} />
            </div>
            {day.stops.length > 0 && routeDayId ? (
              <>
                <div ref={mapRef} className={`scroll-mt-20 ${DAY_MAP_CLASS}`}>
                  <DayMap day={day} itinerary={itinerary} selectedLeadId={selectedLeadId} onSelect={selectFromMap} journey={dayJourney} />
                </div>
                <DayTimeline
                  canSchedule={view === "admin"}
                  key={day.date}
                  day={day}
                  itinerary={itinerary}
                  selectedLeadId={selectedLeadId}
                  onSelect={selectFromTimeline}
                  onRecord={(stop, status) => recordOutcome(routeDayId, stop, status)}
                  onSaveNote={(stop, note) => saveNote(routeDayId, stop, note)}
                  onSaveSale={(stop, sale) => saveSale(routeDayId, stop, sale)}
                />
              </>
            ) : (
              <EmptyDay days={days} date={day.date} onPick={pickDay} />
            )}
          </div>
        </PageContent>
      </MotionConfig>
    </VisitLockContext>
  );
}
