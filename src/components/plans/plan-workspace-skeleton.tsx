import { PageContent, PageHeader } from "@/components/shell/page-header";
import { Skeleton } from "@/components/ui/skeleton";

const REP_ROWS = 3;
const WORKING_DAYS = 5;

export function PlanWorkspaceSkeleton() {
  return (
    <>
      <PageHeader breadcrumb={[{ label: "Plans", href: "/plans" }]} title={<Skeleton className="h-4 w-32" />} />
      <PageContent flush className="gap-4" aria-busy="true" aria-label="Loading the plan">
        <div className="flex flex-wrap items-center gap-9 px-4 pt-2 md:px-6">
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-9 w-64" />
        </div>
        <div className="flex gap-5 px-4 md:px-6">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-20" />
        </div>
        <div className="grid grid-cols-5 gap-1.5 px-4 pt-6 md:grid-cols-[7.5rem_repeat(5,minmax(0,1fr))] md:px-6 xl:grid-cols-[10.5rem_repeat(5,minmax(0,1fr))]">
          {Array.from({ length: REP_ROWS * WORKING_DAYS }, (_, index) => (
            <Skeleton key={index} className="h-[4.75rem] rounded-control md:nth-[5n+1]:col-start-2" />
          ))}
        </div>
        <Skeleton className="min-h-48 flex-1 rounded-none max-md:hidden" />
      </PageContent>
    </>
  );
}
