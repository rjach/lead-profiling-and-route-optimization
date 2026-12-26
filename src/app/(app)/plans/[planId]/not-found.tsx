import Link from "next/link";
import { WeekSketch } from "@/components/shell/empty-visuals";
import { PageContent, PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function PlanNotFound() {
  return (
    <>
      <PageHeader breadcrumb={[{ label: "Plans", href: "/plans" }]} title="Plan not found" />
      <PageContent>
        <EmptyState
          className="pt-10 md:pt-16"
          visual={<WeekSketch />}
          title="This plan is gone"
          description="It was deleted, or the link is not complete."
          action={
            <Button variant="primary" nativeButton={false} render={<Link href="/plans" />}>
              See all plans
            </Button>
          }
        />
      </PageContent>
    </>
  );
}
