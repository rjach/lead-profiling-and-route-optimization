import type { Metadata } from "next";
import Link from "next/link";
import { PageContent, PageHeader } from "@/components/shell/page-header";
import { WeekSketch } from "@/components/shell/empty-visuals";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Plans" };

export default function PlansPage() {
  return (
    <>
      <PageHeader title="Plans" />
      <PageContent>
        <EmptyState
          className="pt-10 md:pt-16"
          visual={<WeekSketch />}
          title="No plans yet"
          description="A plan gives every rep their leads for each day and puts the stops in the order that saves the most driving. You need at least one rep and a few leads to make one."
          action={
            <Button variant="primary" nativeButton={false} render={<Link href="/plans?new=1" />}>
              New plan
            </Button>
          }
        />
      </PageContent>
    </>
  );
}
