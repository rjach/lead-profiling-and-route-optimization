import { Suspense } from "react";
import type { Metadata } from "next";
import { LoadErrorBoundary } from "@/components/overview/load-error";
import { AddRepButton } from "@/components/reps/add-rep";
import { RepsScreen } from "@/components/reps/reps-screen";
import { RepsSkeleton } from "@/components/reps/reps-skeleton";
import { PageContent, PageHeader } from "@/components/shell/page-header";
import { listReps } from "@/server/reps";

export const metadata: Metadata = { title: "Reps" };

async function RepsBody() {
  return <RepsScreen reps={await listReps()} />;
}

/** An empty team shows its own "Add rep" button, so the header leaves it out. */
async function HeaderAction() {
  const reps = await listReps();
  return reps.length > 0 ? <AddRepButton /> : null;
}

export default function RepsPage() {
  return (
    <>
      <PageHeader
        title="Reps"
        actions={
          <Suspense fallback={null}>
            <HeaderAction />
          </Suspense>
        }
      />
      <PageContent>
        <LoadErrorBoundary what="the team">
          <Suspense fallback={<RepsSkeleton />}>
            <RepsBody />
          </Suspense>
        </LoadErrorBoundary>
      </PageContent>
    </>
  );
}
