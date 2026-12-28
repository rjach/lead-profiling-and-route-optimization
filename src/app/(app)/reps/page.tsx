import { Suspense } from "react";
import type { Metadata } from "next";
import { LoadErrorBoundary } from "@/components/overview/load-error";
import { AddRepButton } from "@/components/reps/add-rep";
import { RepsScreen } from "@/components/reps/reps-screen";
import { RepsSkeleton } from "@/components/reps/reps-skeleton";
import { PageContent, PageHeader } from "@/components/shell/page-header";
import { loadTeamPresence } from "@/server/data/users";
import { listPendingInvites, listReps } from "@/server/reps";
import { requireAdminPage } from "@/server/session";

export const metadata: Metadata = { title: "Reps" };

async function RepsBody() {
  const { workspaceId } = await requireAdminPage();
  // Presence stays out of the cached reads: it changes every few seconds, and the 10 second
  // refresh reads it again.
  const [reps, invites, presence] = await Promise.all([
    listReps(workspaceId),
    listPendingInvites(workspaceId),
    loadTeamPresence(workspaceId),
  ]);
  return <RepsScreen reps={reps} invites={invites} presence={presence} />;
}

/** An empty team shows its own "Add rep" button, so the header leaves it out. */
async function HeaderAction() {
  const { workspaceId } = await requireAdminPage();
  const reps = await listReps(workspaceId);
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
