import type { Metadata } from "next";
import { Suspense } from "react";
import { WeekSketch } from "@/components/shell/empty-visuals";
import { PageContent, PageHeader } from "@/components/shell/page-header";
import { NewPlanButton, NewPlanLauncher } from "@/components/plans/new-plan-launcher";
import { PlanList } from "@/components/plans/plan-list";
import { PlanListSkeleton } from "@/components/plans/plan-list-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { listPlans } from "@/server/plans";
import { listReps } from "@/server/reps";

export const metadata: Metadata = { title: "Plans" };

export default function PlansPage() {
  return (
    <>
      <PageHeader title="Plans" actions={<NewPlanButton />} />
      <PageContent>
        <Suspense fallback={<PlanListSkeleton />}>
          <Plans />
        </Suspense>
      </PageContent>
      <Suspense>
        <NewPlan />
      </Suspense>
    </>
  );
}

async function NewPlan() {
  return <NewPlanLauncher reps={await listReps()} />;
}

async function Plans() {
  const plans = await listPlans();
  if (plans.length === 0) return <NoPlans />;
  return <PlanList plans={plans} />;
}

function NoPlans() {
  return (
    <EmptyState
      className="pt-10 md:pt-16"
      visual={<WeekSketch />}
      title="No plans yet"
      description="A plan gives every rep their leads for each working day and puts the stops in the order that saves the most driving. Make one and you can see who goes where within a few seconds."
      action={<NewPlanButton />}
    />
  );
}
