import { Skeleton } from "@/components/ui/skeleton";
import { PLAN_ROW_GRID } from "./plan-list-layout";

const ROW_COUNT = 4;

export function PlanListSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading plans" className="flex flex-col divide-y divide-line">
      {Array.from({ length: ROW_COUNT }, (_, index) => (
        <div key={index} className={PLAN_ROW_GRID}>
          <div className="flex flex-col gap-2 max-lg:col-span-full">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3.5 w-52" />
          </div>
          <Skeleton className="h-6 w-14 rounded-full max-lg:order-last max-lg:justify-self-end" />
          <Skeleton className="h-8 w-10" />
          <Skeleton className="h-8 w-12" />
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-6 w-full max-lg:col-span-2" />
        </div>
      ))}
    </div>
  );
}
