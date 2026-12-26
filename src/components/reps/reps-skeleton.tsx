import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/components/ui/cn";
import { REP_GRID_CLASS, RepListHeader } from "./rep-grid";
import { RepsIntro } from "./reps-intro";

const ROWS = 3;

/** Same columns and row height as the loaded team. */
export function RepsSkeleton() {
  return (
    <div role="status" aria-label="Loading the team" className="flex max-w-4xl flex-col gap-6 pt-2">
      <RepsIntro />
      <div>
        <RepListHeader />
        {Array.from({ length: ROWS }, (_, row) => (
          <div key={row} className={cn(REP_GRID_CLASS, "min-h-14 py-2.5 max-lg:min-h-20")}>
            <div className="flex items-center gap-3">
              <Skeleton className="size-8 rounded-full" />
              <Skeleton className="h-3.5 w-32" />
            </div>
            <Skeleton className="h-3 w-28 max-lg:hidden" />
            <Skeleton className="ml-auto h-3 w-6 max-lg:hidden" />
            <Skeleton className="ml-auto h-3 w-6 max-lg:hidden" />
            <Skeleton className="ml-auto h-[18px] w-8 rounded-full" />
            <Skeleton className="size-5" />
          </div>
        ))}
      </div>
    </div>
  );
}
