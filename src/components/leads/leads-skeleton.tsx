"use client";

import { PageContent, PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DEFAULT_SORT } from "./lead-filters";
import type { OfficeClock } from "./lead-hours";
import { LeadsTable } from "./leads-table";

/** Any time will do: skeleton rows show no hours. */
const NO_CLOCK: OfficeClock = { weekday: "mon", minutes: 0 };

/** The screen before its leads arrive, laid out like the real one so nothing jumps. */
export function LeadsSkeleton() {
  return (
    <>
      <PageHeader
        title="Leads"
        meta={<Skeleton className="h-3 w-40 max-md:hidden" />}
        actions={
          <Button variant="primary" disabled>
            Find more leads
          </Button>
        }
      />
      <PageContent flush aria-busy>
        <div className="flex shrink-0 flex-col gap-2 px-4 pt-1 pb-2 md:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-9 w-44 rounded-control max-md:order-last max-md:h-11 max-md:w-full" />
            <Skeleton className="h-9 w-80 rounded-control max-md:h-11 max-md:w-auto max-md:flex-1" />
            <Skeleton className="h-9 w-24 rounded-control max-md:h-11" />
          </div>
          <div className="flex h-7 items-center">
            <Skeleton className="h-3 w-16" />
          </div>
        </div>
        <LeadsTable leads={[]} clock={NO_CLOCK} sort={DEFAULT_SORT} loading />
      </PageContent>
    </>
  );
}
