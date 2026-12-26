import type { Metadata } from "next";
import Link from "next/link";
import { PageContent, PageHeader } from "@/components/shell/page-header";
import { RouteSketch } from "@/components/shell/empty-visuals";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Overview" };

export default function OverviewPage() {
  return (
    <>
      <PageHeader title="Overview" />
      <PageContent>
        <EmptyState
          className="pt-10 md:pt-16"
          visual={<RouteSketch />}
          title="Nothing planned yet"
          description="This is where the week shows up: who visits whom each day, how far each rep drives and which leads are still waiting. It fills in once there are leads, reps and a plan."
          action={
            <Button variant="primary" nativeButton={false} render={<Link href="/leads" />}>
              Find leads
            </Button>
          }
          secondaryAction={
            <Button variant="ghost" nativeButton={false} render={<Link href="/reps" />}>
              Add reps
            </Button>
          }
        />
      </PageContent>
    </>
  );
}
