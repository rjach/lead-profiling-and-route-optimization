import { Suspense } from "react";
import type { Metadata } from "next";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { FollowUpsProvider } from "@/components/follow-ups/follow-ups-context";
import { ItineraryMissing } from "@/components/itinerary/itinerary-missing";
import { ItineraryScreen } from "@/components/itinerary/itinerary-screen";
import { ItinerarySkeleton } from "@/components/itinerary/itinerary-skeleton";
import { pickStartDay, toItinerary } from "@/components/itinerary/itinerary-data";
import { loadJourneys } from "@/server/data/journeys";
import { loadNotificationPrefs } from "@/server/data/notifications";
import { officeToday } from "@/server/dates";
import { getFollowUps, getRepFollowUps } from "@/server/follow-ups";
import { getPlan } from "@/server/plans";
import { getSessionUser } from "@/server/session";

export const metadata: Metadata = { title: "Itinerary" };

type ItineraryPageProps = PageProps<"/itinerary/[planId]/[repId]">;

async function Itinerary({ params, searchParams }: ItineraryPageProps) {
  const [{ planId, repId }, { date }, user] = await Promise.all([params, searchParams, getSessionUser()]);
  if (!user) redirect("/login?expired=1");
  const { workspaceId } = user;
  if (!workspaceId) return <ItineraryMissing view="rep" />;
  // A rep sees only their own route; anyone else's looks the same as a route that does not exist.
  const view = user.role === "ADMIN" ? "admin" : "rep";
  if (view === "rep" && user.repId !== repId) return <ItineraryMissing view="rep" />;
  const [plan, followUps] = await Promise.all([
    getPlan(workspaceId, planId),
    view === "rep" ? getRepFollowUps(workspaceId, repId) : getFollowUps(workspaceId),
  ]);
  const itinerary = plan ? toItinerary(plan, repId) : null;
  if (!itinerary) return <ItineraryMissing planId={plan?.id} view={view} />;

  // "Today" has to be read per request, never prerendered.
  await io();
  const today = officeToday();
  const startDate = pickStartDay(plan?.days ?? [], today, typeof date === "string" ? date : undefined);
  const [journeys, prefs] = await Promise.all([
    loadJourneys(workspaceId, repId, plan?.days ?? []),
    view === "rep" ? loadNotificationPrefs(user.id) : null,
  ]);
  return (
    <FollowUpsProvider followUps={followUps}>
      <ItineraryScreen
        key={`${planId}:${repId}`}
        itinerary={itinerary}
        today={today}
        startDate={startDate}
        view={view}
        journeys={journeys}
        notificationsOn={prefs?.enabled ?? true}
      />
    </FollowUpsProvider>
  );
}

/** The page a sales rep opens on the road: one day's stops in order, with a tap to record each. */
export default function ItineraryPage(props: ItineraryPageProps) {
  return (
    <Suspense fallback={<ItinerarySkeleton />}>
      <Itinerary {...props} />
    </Suspense>
  );
}
