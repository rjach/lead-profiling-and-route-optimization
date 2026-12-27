import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { FollowUpsProvider } from "@/components/follow-ups/follow-ups-context";
import { PlanWorkspace } from "@/components/plans/plan-workspace";
import { PlanWorkspaceSkeleton } from "@/components/plans/plan-workspace-skeleton";
import { officeToday } from "@/server/dates";
import { getFollowUps } from "@/server/follow-ups";
import { getPlan } from "@/server/plans";

export async function generateMetadata({ params }: PageProps<"/plans/[planId]">): Promise<Metadata> {
  const plan = await getPlan((await params).planId);
  return { title: plan?.name ?? "Plan not found" };
}

export default function PlanPage({ params }: PageProps<"/plans/[planId]">) {
  return (
    <Suspense fallback={<PlanWorkspaceSkeleton />}>
      <LoadedPlan params={params} />
    </Suspense>
  );
}

async function LoadedPlan({ params }: Pick<PageProps<"/plans/[planId]">, "params">) {
  const { planId } = await params;
  const [plan, followUps] = await Promise.all([getPlan(planId), getFollowUps()]);
  if (!plan) notFound();
  // "Today" must be the day of this request, not of the build.
  await connection();
  return (
    <FollowUpsProvider followUps={followUps}>
      <PlanWorkspace key={plan.id} plan={plan} today={officeToday()} />
    </FollowUpsProvider>
  );
}
