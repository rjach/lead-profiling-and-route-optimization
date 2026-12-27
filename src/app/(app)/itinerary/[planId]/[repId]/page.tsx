import { Suspense } from "react";
import type { Metadata } from "next";
import { io } from "next/cache";
import { FollowUpsProvider } from "@/components/follow-ups/follow-ups-context";
import { ItineraryMissing } from "@/components/itinerary/itinerary-missing";
import { ItineraryScreen } from "@/components/itinerary/itinerary-screen";
import { ItinerarySkeleton } from "@/components/itinerary/itinerary-skeleton";
import { pickStartDay, toItinerary } from "@/components/itinerary/itinerary-data";
import { officeToday } from "@/server/dates";
import { getFollowUps } from "@/server/follow-ups";
import { getPlan } from "@/server/plans";

export const metadata: Metadata = { title: "Itinerary" };

type ItineraryPageProps = PageProps<"/itinerary/[planId]/[repId]">;

async function Itinerary({ params, searchParams }: ItineraryPageProps) {
  const [{ planId, repId }, { date }] = await Promise.all([params, searchParams]);
  const [plan, followUps] = await Promise.all([getPlan(planId), getFollowUps()]);
  const itinerary = plan ? toItinerary(plan, repId) : null;
  if (!itinerary) return <ItineraryMissing planId={plan?.id} />;

  // "Today" has to be read per request, never prerendered.
  await io();
  const today = officeToday();
  const startDate = pickStartDay(plan?.days ?? [], today, typeof date === "string" ? date : undefined);
  return (
    <FollowUpsProvider followUps={followUps}>
      <ItineraryScreen key={`${planId}:${repId}`} itinerary={itinerary} today={today} startDate={startDate} />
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
