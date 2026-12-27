import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ItinerarySkeleton } from "@/components/itinerary/itinerary-skeleton";
import { RepHome } from "@/components/itinerary/rep-home";
import { LoadErrorBoundary } from "@/components/overview/load-error";
import { OverviewScreen } from "@/components/overview/overview-screen";
import { OverviewSkeleton } from "@/components/overview/overview-skeleton";
import { PageContent, PageHeader } from "@/components/shell/page-header";
import { getFollowUps } from "@/server/follow-ups";
import { getOverview } from "@/server/overview";
import { getSessionUser } from "@/server/session";

export const metadata: Metadata = { title: "Home" };

async function OverviewBody({ workspaceId }: { workspaceId: string }) {
  const [overview, followUps] = await Promise.all([getOverview(workspaceId), getFollowUps(workspaceId)]);
  return <OverviewScreen overview={overview} followUps={followUps} />;
}

/** The admin's home: today across the whole team. */
function AdminOverview({ workspaceId }: { workspaceId: string }) {
  return (
    <>
      <PageHeader title="Overview" />
      <PageContent>
        <LoadErrorBoundary what="today's overview">
          <Suspense fallback={<OverviewSkeleton />}>
            <OverviewBody workspaceId={workspaceId} />
          </Suspense>
        </LoadErrorBoundary>
      </PageContent>
    </>
  );
}

/** Admins get the team overview; a field rep gets their own route and nothing else. */
async function Home({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const user = await getSessionUser();
  if (!user) redirect("/login?expired=1");
  if (user.role === "ADMIN" && user.workspaceId) return <AdminOverview workspaceId={user.workspaceId} />;
  const { date } = await searchParams;
  return <RepHome user={user} requestedDate={typeof date === "string" ? date : undefined} />;
}

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<ItinerarySkeleton title="Loading" />}>
      <Home searchParams={searchParams} />
    </Suspense>
  );
}
