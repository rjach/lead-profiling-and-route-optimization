import { Suspense } from "react";
import type { Metadata } from "next";
import { LoadErrorBoundary } from "@/components/overview/load-error";
import { OverviewScreen } from "@/components/overview/overview-screen";
import { OverviewSkeleton } from "@/components/overview/overview-skeleton";
import { PageContent, PageHeader } from "@/components/shell/page-header";
import { getFollowUps } from "@/server/follow-ups";
import { getOverview } from "@/server/overview";

export const metadata: Metadata = { title: "Overview" };

async function OverviewBody() {
  const [overview, followUps] = await Promise.all([getOverview(), getFollowUps()]);
  return <OverviewScreen overview={overview} followUps={followUps} />;
}

export default function OverviewPage() {
  return (
    <>
      <PageHeader title="Overview" />
      <PageContent>
        <LoadErrorBoundary what="today's overview">
          <Suspense fallback={<OverviewSkeleton />}>
            <OverviewBody />
          </Suspense>
        </LoadErrorBoundary>
      </PageContent>
    </>
  );
}
