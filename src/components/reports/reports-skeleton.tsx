import { Skeleton } from "@/components/ui/skeleton";

const STATS = 4;
const ROWS = 4;

/** Same blocks as the loaded report: the toolbar, the numbers, the chart and the table. */
export function ReportsSkeleton() {
  return (
    <div role="status" aria-label="Loading the reports" className="flex max-w-6xl flex-col gap-10 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-8 w-72 rounded-control" />
        <Skeleton className="h-9 w-32 rounded-control" />
      </div>
      <div className="grid grid-cols-2 gap-x-10 gap-y-6 lg:grid-cols-4">
        {Array.from({ length: STATS }, (_, index) => (
          <div key={index} className="flex flex-col gap-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-28" />
            <Skeleton className="h-2.5 w-20" />
          </div>
        ))}
      </div>
      <Skeleton className="h-56 w-full rounded-card" />
      <div className="flex flex-col gap-3">
        {Array.from({ length: ROWS }, (_, index) => (
          <Skeleton key={index} className="h-4 w-full" />
        ))}
      </div>
    </div>
  );
}
