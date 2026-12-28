import { connection } from "next/server";
import Link from "next/link";
import { BellRing } from "lucide-react";
import { FollowUpsProvider } from "@/components/follow-ups/follow-ups-context";
import { PageContent, PageHeader } from "@/components/shell";
import { RouteSketch } from "@/components/shell/empty-visuals";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { SessionUser } from "@/lib/auth/config";
import { loadJourneys } from "@/server/data/journeys";
import { loadNotificationPrefs } from "@/server/data/notifications";
import { findRepPlanId } from "@/server/data/plans";
import { officeToday } from "@/server/dates";
import { getRepFollowUps } from "@/server/follow-ups";
import { getPlan } from "@/server/plans";
import { pickStartDay, toItinerary } from "./itinerary-data";
import { ItineraryScreen } from "./itinerary-screen";

function Waiting({ title, description }: { title: string; description: string }) {
  return (
    <>
      <PageHeader title="My route" />
      <PageContent>
        <EmptyState
          className="pt-10 md:pt-16"
          visual={<RouteSketch />}
          title={title}
          description={description}
          action={
            <Button
              variant="primary"
              size="lg"
              nativeButton={false}
              leadingIcon={<BellRing aria-hidden />}
              render={<Link href="/settings?section=notifications" />}
            >
              Turn on notifications
            </Button>
          }
        />
      </PageContent>
    </>
  );
}

/**
 * A field rep's home: their route on the current plan, a day at a time. Only this rep's days and
 * follow-ups are sent to the phone.
 */
export async function RepHome({ user, requestedDate }: { user: SessionUser; requestedDate?: string }) {
  if (!user.repId || !user.workspaceId) {
    return (
      <Waiting
        title="Your login is not linked to a rep yet"
        description="Your admin connects your account to your name on the Reps screen. Turn on notifications now, and you will hear as soon as a route is ready."
      />
    );
  }
  // "Today" has to be read per request, never prerendered.
  await connection();
  const today = officeToday();
  const planId = await findRepPlanId(user.repId, today);
  const { workspaceId } = user;
  const [plan, followUps] = await Promise.all([
    planId ? getPlan(workspaceId, planId) : null,
    getRepFollowUps(workspaceId, user.repId),
  ]);
  const itinerary = plan ? toItinerary(plan, user.repId) : null;
  if (!plan || !itinerary) {
    return (
      <Waiting
        title="No route yet"
        description="When your admin plans your visits, your day appears here with every stop in order. Turn on notifications to hear the moment it is ready."
      />
    );
  }
  const [journeys, prefs] = await Promise.all([loadJourneys(workspaceId, user.repId, plan.days), loadNotificationPrefs(user.id)]);
  return (
    <FollowUpsProvider followUps={followUps}>
      <ItineraryScreen
        itinerary={itinerary}
        today={today}
        startDate={pickStartDay(plan.days, today, requestedDate)}
        view="rep"
        journeys={journeys}
        notificationsOn={prefs.enabled}
      />
    </FollowUpsProvider>
  );
}
