import Link from "next/link";
import { FollowUpList } from "@/components/follow-ups/follow-up-list";
import { Button } from "@/components/ui/button";
import type { FollowUpView, OverviewRoute, OverviewView, PlanSummary } from "@/server/types";
import { DayRoutes } from "./day-routes";
import { describeNextDay, describeProgress, describeRoutes, formatLongDay } from "./format";
import { LeadBook } from "./lead-book";
import { PlanStanding } from "./plan-standing";
import { SetupSteps } from "./setup-steps";

interface ShownDay {
  heading: string;
  routes: OverviewRoute[];
  /** What is happening. */
  lead: string;
  /** The quieter second sentence. */
  follow: string;
}

function pickDay({ today, todayRoutes, nextDay }: OverviewView): ShownDay | null {
  if (todayRoutes.some((route) => route.stops.length > 0)) {
    return {
      heading: "Today's routes",
      routes: todayRoutes,
      lead: `Today ${describeRoutes(todayRoutes)}.`,
      follow: describeProgress(todayRoutes),
    };
  }
  if (!nextDay) return null;
  return {
    heading: `Routes for ${formatLongDay(nextDay.date)}`,
    routes: nextDay.routes,
    lead: "No visits today.",
    follow: `${describeNextDay(nextDay.date, today)}, ${describeRoutes(nextDay.routes)}.`,
  };
}

function LeadSentence({ today, lead, follow }: { today: string; lead: string; follow: string }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-small text-fg-3">{formatLongDay(today)}</p>
      <p className="max-w-5xl text-heading font-semibold text-balance text-fg sm:text-display">
        {lead} <span className="text-fg-3">{follow}</span>
      </p>
    </div>
  );
}

function NothingScheduled({ today, plan }: { today: string; plan: PlanSummary }) {
  return (
    <div className="flex flex-col items-start gap-5">
      <LeadSentence today={today} lead="No visits are scheduled." follow={`${plan.name} has no routes left from today on.`} />
      <Button variant="primary" nativeButton={false} render={<Link href="/plans?new=1" />}>
        New plan
      </Button>
    </div>
  );
}

/** The home screen: what is happening today, then how the plan and the lead book stand. */
export function OverviewScreen({ overview, followUps }: { overview: OverviewView; followUps: FollowUpView[] }) {
  const { plan, today, leads, repCount } = overview;
  if (!overview.office || !plan || repCount === 0) return <SetupSteps overview={overview} />;
  const day = pickDay(overview);
  return (
    <div className="flex max-w-6xl flex-col gap-10 pt-4 md:pt-6">
      {day ? <LeadSentence today={today} lead={day.lead} follow={day.follow} /> : <NothingScheduled today={today} plan={plan} />}
      <FollowUpList followUps={followUps} today={today} showRep className="max-w-3xl" />
      {day ? <DayRoutes routes={day.routes} planId={plan.id} heading={day.heading} /> : null}
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <PlanStanding plan={plan} />
        <LeadBook leads={leads} />
      </div>
    </div>
  );
}
