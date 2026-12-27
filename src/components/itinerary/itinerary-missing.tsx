import Link from "next/link";
import { PageContent, PageHeader } from "@/components/shell";
import { RouteSketch } from "@/components/shell/empty-visuals";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

/** Shown when the plan is gone, or when it is there but this rep is not on it. */
export function ItineraryMissing({ planId, view = "admin" }: { planId?: string; view?: "admin" | "rep" }) {
  if (view === "rep") return <RepItineraryMissing />;
  return (
    <>
      <PageHeader title="Itinerary" />
      <PageContent>
        <EmptyState
          className="pt-10 md:pt-16"
          visual={<RouteSketch />}
          title={planId ? "This rep is not on the plan" : "This plan no longer exists"}
          description={
            planId
              ? "The plan was made for other reps. Open it to see who visits whom."
              : "It may have been deleted. Ask your manager for the new link, or open the current plans."
          }
          action={
            <Button
              variant="primary"
              size="lg"
              nativeButton={false}
              render={<Link href={planId ? `/plans/${planId}` : "/plans"} />}
            >
              {planId ? "Open the plan" : "See all plans"}
            </Button>
          }
        />
      </PageContent>
    </>
  );
}

/** A field rep followed a link to a route that is gone or is not theirs: send them back to their own. */
function RepItineraryMissing() {
  return (
    <>
      <PageHeader title="Route" />
      <PageContent>
        <EmptyState
          className="pt-10 md:pt-16"
          visual={<RouteSketch />}
          title="This route is not yours, or it was removed"
          description="Your own route is always on your home screen. Ask your admin if you expected to see this one."
          action={
            <Button variant="primary" size="lg" nativeButton={false} render={<Link href="/" />}>
              Open my route
            </Button>
          }
        />
      </PageContent>
    </>
  );
}
