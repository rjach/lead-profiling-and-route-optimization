import { Suspense } from "react";
import type { Metadata } from "next";
import { LoadErrorBoundary } from "@/components/overview/load-error";
import { ReportsScreen } from "@/components/reports/reports-screen";
import { ReportsSkeleton } from "@/components/reports/reports-skeleton";
import { PageContent, PageHeader } from "@/components/shell/page-header";
import { readReportRange } from "@/server/data/report-logic";
import { getReport } from "@/server/reports";
import { requireAdminPage } from "@/server/session";

export const metadata: Metadata = { title: "Reports" };

async function ReportsBody({ searchParams }: Pick<PageProps<"/reports">, "searchParams">) {
  const { workspaceId } = await requireAdminPage();
  const range = readReportRange((await searchParams).range);
  return <ReportsScreen report={await getReport(workspaceId, range)} />;
}

export default function ReportsPage({ searchParams }: PageProps<"/reports">) {
  return (
    <>
      <PageHeader title="Reports" />
      <PageContent>
        <LoadErrorBoundary what="the reports">
          <Suspense fallback={<ReportsSkeleton />}>
            <ReportsBody searchParams={searchParams} />
          </Suspense>
        </LoadErrorBoundary>
      </PageContent>
    </>
  );
}
