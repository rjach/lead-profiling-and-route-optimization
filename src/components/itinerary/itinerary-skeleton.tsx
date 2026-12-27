import { LeadMapSkeleton } from "@/components/map/lead-map";
import { PageContent, PageHeader } from "@/components/shell";
import { cn } from "@/components/ui/cn";
import { Skeleton } from "@/components/ui/skeleton";
import { DAY_BAR_CLASS, DAY_GRID_CLASS, DAY_MAP_CLASS } from "./itinerary-layout";
import { TimelineRow } from "./timeline-row";

const WEEK_DAYS = 5;
const STOPS = 3;

function StopSkeleton() {
  return (
    <TimelineRow marker={<Skeleton className="size-7 rounded-full" />}>
      <div className="flex flex-col gap-2 pt-1">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-5 w-52 max-w-full" />
        <Skeleton className="h-4 w-full max-w-64" />
        <Skeleton className="mt-2 h-11 w-full max-w-72 rounded-control sm:h-9" />
        <Skeleton className="h-11 w-full max-w-64 rounded-control sm:h-9" />
      </div>
    </TimelineRow>
  );
}

/** The itinerary's own shape while the plan loads. */
export function ItinerarySkeleton({ title = "Itinerary" }: { title?: string }) {
  return (
    <>
      <PageHeader title={title} />
      <PageContent className="p-0 md:px-0" aria-busy>
        <p role="status" className="sr-only">
          Loading the route
        </p>
        <div className={cn(DAY_BAR_CLASS, "flex gap-1 px-4 py-1.5 md:px-6")}>
          {Array.from({ length: WEEK_DAYS }, (_, index) => (
            <Skeleton key={index} className="h-14 min-w-13 max-w-18 flex-1 rounded-control" />
          ))}
        </div>
        <div className={DAY_GRID_CLASS}>
          <div className="flex flex-col gap-3">
            <Skeleton className="h-7 w-56" />
            <Skeleton className="h-10 w-full max-w-72" />
          </div>
          <LeadMapSkeleton className={cn("rounded-card", DAY_MAP_CLASS)} />
          <ol aria-hidden>
            {Array.from({ length: STOPS }, (_, index) => (
              <StopSkeleton key={index} />
            ))}
          </ol>
        </div>
      </PageContent>
    </>
  );
}
