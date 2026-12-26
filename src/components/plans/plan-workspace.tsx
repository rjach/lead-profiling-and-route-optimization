"use client";

import * as React from "react";
import { ChevronsLeft, ChevronsRight, RefreshCw } from "lucide-react";
import { PageContent, PageHeader, useRegisterCommands, type Command } from "@/components/shell";
import { LeadMapSkeleton } from "@/components/map/lead-map";
import { cn } from "@/components/ui/cn";
import { Tab, Tabs, TabsList } from "@/components/ui/tabs";
import { useBreakpoint } from "@/components/ui/use-media-query";
import type { Day, PlanView } from "@/server/types";
import { Coverage } from "./coverage";
import { DayPanel } from "./day-panel";
import { TimelineLegend } from "./day-timeline";
import { dayRange, groupWeeks } from "./format";
import { PhoneSchedule } from "./phone-schedule";
import { PlanActionsBar, REPLAN_LABEL } from "./plan-actions-bar";
import { PlanCalendar, type RouteDayLookup } from "./plan-calendar";
import { PlanMap } from "./plan-map";
import { PlanSummaryStrip } from "./plan-summary";
import { PlanTitle } from "./plan-title";
import { usePlanSelection, type PlanScreen } from "./use-plan-selection";
import { useStopStatuses } from "./use-stop-statuses";
import { useWeekPaging } from "./use-week-paging";
import { WeekPager } from "./week-pager";

const BREADCRUMB = [{ label: "Plans", href: "/plans" }] as const;

/** The day a rep's phone view and the day commands start from: today when the plan covers it, else the first. */
const startingDay = (days: readonly Day[], today: Day) => (days.includes(today) ? today : days[0]);

/** Everything about one plan: the calendar, the map and the selected day, or the coverage behind them. */
export function PlanWorkspace({ plan, today }: { plan: PlanView; today: Day }) {
  const { selection, select } = usePlanSelection(plan);
  const { routeDays, changeStop } = useStopStatuses(plan);
  const [replanOpen, setReplanOpen] = React.useState(false);
  const [selectedLeadId, setSelectedLeadId] = React.useState<string | null>(null);
  // False until the browser says otherwise, so a phone never mounts the desktop map and panel.
  const isDesktop = useBreakpoint("md", false);

  const weeks = React.useMemo(() => groupWeeks(plan.days), [plan.days]);
  const paging = useWeekPaging(weeks, selection.date ?? startingDay(plan.days, today));
  const week = weeks[paging.index];

  const findDay = React.useMemo((): RouteDayLookup => {
    const byCell = new Map(routeDays.map((day) => [`${day.repId}:${day.date}`, day]));
    return (repId, date) => byCell.get(`${repId}:${date}`);
  }, [routeDays]);

  const selectCell = (cell: { repId: string; date: Day }) => {
    setSelectedLeadId(null);
    select(cell);
  };
  const closeDay = () => {
    setSelectedLeadId(null);
    select({ repId: null, date: null });
  };

  // On a phone one rep and day are always on show, so gaps in the selection are filled in.
  const shownRep = plan.reps.find((rep) => rep.id === selection.repId) ?? plan.reps[0];
  const shownDate = selection.date ?? startingDay(plan.days, today);
  const shownDay = shownRep ? findDay(shownRep.id, shownDate) : undefined;
  const isDaySelected = selection.repId !== null && selection.date !== null;

  /** Moves the selected day along the plan, or opens the starting day when none is selected. */
  const stepDay = (by: number): (() => void) | null => {
    if (!shownRep) return null;
    if (selection.date === null) return () => selectCell({ repId: shownRep.id, date: shownDate });
    const date = plan.days[plan.days.indexOf(selection.date) + by];
    return date ? () => selectCell({ repId: shownRep.id, date }) : null;
  };
  const previousDay = stepDay(-1);
  const nextDay = stepDay(1);
  usePlanCommands({ previousDay, nextDay, replan: () => setReplanOpen(true) });

  if (!shownRep) return null;
  const details = {
    plan,
    rep: shownRep,
    routeDay: shownDay,
    changeStop,
    selectedLeadId,
    onSelectLead: setSelectedLeadId,
  };
  const pager = { weeks, index: paging.index, onIndexChange: paging.show };

  // Away from a day, a lead on the map opens the day it is visited.
  const openLead = (leadId: string) => {
    setSelectedLeadId(leadId);
    if (isDaySelected || !isDesktop) return;
    const day = routeDays.find((each) => each.stops.some((stop) => stop.leadId === leadId));
    if (day) select({ repId: day.repId, date: day.date });
  };

  return (
    <>
      <PageHeader
        breadcrumb={BREADCRUMB}
        title={<PlanTitle planId={plan.id} name={plan.name} />}
        meta={
          <span className="@max-[44rem]/topbar:hidden">
            {dayRange(plan.startDate, plan.endDate)}, {plan.rules.shiftStart} to {plan.rules.shiftEnd}
          </span>
        }
        actions={<PlanActionsBar plan={plan} replanOpen={replanOpen} onReplanOpenChange={setReplanOpen} />}
      />
      <PageContent flush className={cn("gap-3 max-md:overflow-y-auto", selection.screen === "coverage" && "overflow-y-auto")}>
        <div className="flex shrink-0 flex-col gap-3 px-4 pt-1 md:px-6">
          <PlanSummaryStrip totals={plan.totals} routeDays={routeDays} />
          <div className="flex min-h-9 items-center justify-between gap-4">
            <Tabs value={selection.screen} onValueChange={(screen) => select({ screen: screen as PlanScreen })}>
              <TabsList>
                <Tab value="schedule">Schedule</Tab>
                <Tab value="coverage">Coverage</Tab>
              </TabsList>
            </Tabs>
            {selection.screen === "schedule" ? (
              <div className="flex items-center gap-5 max-md:hidden">
                <TimelineLegend className={isDaySelected ? "hidden 2xl:flex" : "hidden xl:flex"} />
                <WeekPager {...pager} />
              </div>
            ) : null}
          </div>
        </div>

        {selection.screen === "coverage" ? (
          <div className="px-4 pt-2 pb-12 md:px-6">
            <Coverage plan={plan} />
          </div>
        ) : (
          <>
            <div className="max-h-[52%] shrink-0 overflow-y-auto overscroll-contain px-4 pb-1 max-md:hidden md:px-6">
              <PlanCalendar
                plan={plan}
                week={week}
                today={today}
                findDay={findDay}
                selection={selection}
                onSelectCell={selectCell}
                onSelectRep={(repId) => select({ repId, date: null })}
                onShowDate={paging.showDate}
              />
            </div>
            {isDesktop ? (
              <PlanMap
                plan={plan}
                routeDays={routeDays}
                repId={selection.repId}
                routeDay={isDaySelected ? shownDay : undefined}
                selectedLeadId={selectedLeadId}
                onSelectLead={openLead}
                className="min-h-48 flex-1"
              />
            ) : (
              <>
                {/* Holds the map's place on wide screens until the browser reports its width. */}
                <LeadMapSkeleton className="min-h-48 flex-1 max-md:hidden" />
                <div className="px-4 pb-8 md:hidden">
                  <PhoneSchedule
                    {...details}
                    date={shownDate}
                    today={today}
                    week={week}
                    pager={pager}
                    findDay={findDay}
                    onSelect={selectCell}
                    renderMap={() => (
                      <PlanMap
                        plan={plan}
                        routeDays={routeDays}
                        repId={shownRep.id}
                        routeDay={shownDay}
                        selectedLeadId={selectedLeadId}
                        onSelectLead={openLead}
                        pageScroll
                        className="h-[55dvh] rounded-card"
                      />
                    )}
                  />
                </div>
              </>
            )}
          </>
        )}
      </PageContent>
      <DayPanel
        {...details}
        open={isDesktop && isDaySelected && selection.screen === "schedule"}
        date={shownDate}
        onClose={closeDay}
        onPreviousDay={previousDay}
        onNextDay={nextDay}
      />
    </>
  );
}

type PlanCommandHandlers = { previousDay: (() => void) | null; nextDay: (() => void) | null; replan: () => void };

function usePlanCommands(handlers: PlanCommandHandlers) {
  // The palette keeps its commands until they change, so they reach the latest handlers through a ref.
  const latest = React.useRef(handlers);
  React.useEffect(() => {
    latest.current = handlers;
  });
  const commands = React.useMemo(
    (): Command[] => [
      { id: "plan.replan", label: REPLAN_LABEL, group: "This plan", icon: RefreshCw, run: () => latest.current.replan() },
      { id: "plan.next-day", label: "Next day", group: "This plan", icon: ChevronsRight, run: () => latest.current.nextDay?.() },
      { id: "plan.previous-day", label: "Previous day", group: "This plan", icon: ChevronsLeft, run: () => latest.current.previousDay?.() },
    ],
    [],
  );
  useRegisterCommands(commands);
}
