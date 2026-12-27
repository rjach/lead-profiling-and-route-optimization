"use client";

import * as React from "react";
import { MotionConfig } from "motion/react";
import { FollowUpList } from "@/components/follow-ups/follow-up-list";
import { useFollowUps } from "@/components/follow-ups/follow-ups-context";
import { PageContent, PageHeader } from "@/components/shell";
import { RouteSketch } from "@/components/shell/empty-visuals";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { Day } from "@/server/types";
import { DayMap } from "./day-map";
import { DaySummary } from "./day-summary";
import { DaySwitcher } from "./day-switcher";
import { DayTimeline, stopElementId } from "./day-timeline";
import type { Itinerary, ItineraryDay } from "./itinerary-data";
import { formatLongDay } from "./itinerary-format";
import { DAY_BAR_CLASS, DAY_GRID_CLASS, DAY_MAP_CLASS } from "./itinerary-layout";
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
          : "This plan has no stops for you yet. Ask your manager to plan it again."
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
}

/** The rep's follow-ups for a day. Today also collects the ones that were missed. */
function useFollowUpsOn(repId: string, date: Day, today: Day) {
  return useFollowUps().filter(
    ({ rep, dueDate }) => rep.id === repId && (dueDate === date || (date === today && dueDate < today)),
  );
}

/** One rep's route, a day at a time. */
export function ItineraryScreen({ itinerary, today, startDate }: ItineraryScreenProps) {
  const [date, setDate] = React.useState(startDate);
  const [selectedLeadId, setSelectedLeadId] = React.useState<string | null>(null);
  const { days, recordOutcome, saveNote } = useStopOutcomes(itinerary.days);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const mapRef = React.useRef<HTMLDivElement>(null);
  const panelId = React.useId();
  const day = days.find((each) => each.date === date) ?? days[0];
  const followUps = useFollowUpsOn(itinerary.rep.id, day?.date ?? date, today);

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
  return (
    <MotionConfig reducedMotion="user">
      <PageHeader
        title={itinerary.rep.name}
        breadcrumb={[
          { label: "Plans", href: "/plans" },
          { label: itinerary.planName, href: `/plans/${itinerary.planId}` },
        ]}
      />
      <PageContent ref={contentRef} className="p-0 md:px-0">
        <div className={DAY_BAR_CLASS}>
          <DaySwitcher days={days} value={day.date} today={today} panelId={panelId} onValueChange={pickDay} />
        </div>
        <div id={panelId} role="tabpanel" aria-label={formatLongDay(day.date)} className={DAY_GRID_CLASS}>
          <div className="flex flex-col gap-5">
            <DaySummary day={day} isToday={day.date === today} />
            <FollowUpList followUps={followUps} today={today} />
          </div>
          {day.stops.length > 0 && routeDayId ? (
            <>
              <div ref={mapRef} className={`scroll-mt-20 ${DAY_MAP_CLASS}`}>
                <DayMap day={day} itinerary={itinerary} selectedLeadId={selectedLeadId} onSelect={selectFromMap} />
              </div>
              <DayTimeline
                key={day.date}
                day={day}
                itinerary={itinerary}
                selectedLeadId={selectedLeadId}
                onSelect={selectFromTimeline}
                onRecord={(stop, status) => recordOutcome(routeDayId, stop, status)}
                onSaveNote={(stop, note) => saveNote(routeDayId, stop, note)}
              />
            </>
          ) : (
            <EmptyDay days={days} date={day.date} onPick={pickDay} />
          )}
        </div>
      </PageContent>
    </MotionConfig>
  );
}
