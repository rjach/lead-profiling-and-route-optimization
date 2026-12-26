import { Skeleton } from "@/components/ui/skeleton";

const REP_ROWS = 3;
const STOP_CELLS = 6;

/** Same blocks as the loaded screen: sentence, one row per rep, plan and lead book. */
export function OverviewSkeleton() {
  return (
    <div role="status" aria-label="Loading the overview" className="flex max-w-6xl flex-col gap-10 pt-4 md:pt-6">
      <div className="flex flex-col gap-2.5">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-7 w-full max-w-xl" />
      </div>
      <div className="flex flex-col gap-1">
        <Skeleton className="h-5 w-32" />
        {Array.from({ length: REP_ROWS }, (_, row) => (
          <div key={row} className="grid gap-x-6 gap-y-4 py-4 xl:grid-cols-[12rem_minmax(0,1fr)]">
            <div className="flex items-center gap-3 self-start">
              <Skeleton className="size-8 rounded-full" />
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-y-3 sm:grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] xl:mr-28 xl:pt-2">
              {Array.from({ length: STOP_CELLS }, (_, cell) => (
                <div key={cell} className="flex gap-3 sm:h-[74px] sm:flex-col sm:gap-2">
                  <Skeleton className="size-4 rounded-full" />
                  <Skeleton className="h-3 w-10" />
                  <Skeleton className="h-3 w-24" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-1.5 w-full rounded-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-10 w-32" />
          <Skeleton className="h-5 w-64 max-w-full" />
        </div>
      </div>
    </div>
  );
}
