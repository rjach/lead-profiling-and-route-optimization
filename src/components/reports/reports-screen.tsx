"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Download } from "lucide-react";
import { plural } from "@/components/plans/format";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { Stat } from "@/components/ui/stat";
import { Tab, Tabs, TabsList, TabsPanel } from "@/components/ui/tabs";
import { cn } from "@/components/ui/cn";
import type { ReportRange, ReportView } from "@/server/types";
import { DONE_FILL, PLANNED_FILL } from "./report-colors";
import { formatPeriod, RANGE_OPTIONS } from "./report-format";
import { ReportTable } from "./report-table";

// Recharts is heavy and only this card needs it, so it loads after the numbers are on screen.
const ReportChart = dynamic(() => import("./report-chart"), { ssr: false, loading: () => <Skeleton className="size-full rounded-card" /> });

type Breakdown = "rep" | "area" | "line";

function RangeBar({ report }: { report: ReportView }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = React.useTransition();
  const [range, setRange] = React.useOptimistic(report.range);
  const pick = (next: ReportRange) =>
    startTransition(() => {
      setRange(next);
      router.replace(`${pathname}?range=${next}`, { scroll: false });
    });
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl aria-label="Period" value={range} onValueChange={pick} options={RANGE_OPTIONS} />
        <span className={cn("text-small text-fg-3 transition-opacity duration-quick", pending && "opacity-50")} aria-live="polite">
          {pending ? "Loading" : formatPeriod(report.from, report.to)}
        </span>
      </div>
      <Button
        nativeButton={false}
        leadingIcon={<Download aria-hidden />}
        render={<a href={`/reports/export?range=${report.range}`} download />}
      >
        Export CSV
      </Button>
    </div>
  );
}

function Headline({ report }: { report: ReportView }) {
  const { totals, currency } = report;
  return (
    <div className="grid grid-cols-2 gap-x-10 gap-y-6 lg:grid-cols-4">
      <Stat size="lg" label="Visits done" value={totals.done} hint={`of ${plural(totals.planned, "planned visit")}`} />
      <Stat
        size="lg"
        label="Orders"
        value={totals.orders}
        hint={totals.conversion === null ? "No visits yet" : `${Math.round(totals.conversion * 100)}% of visits done`}
      />
      <Stat
        size="lg"
        label="Order value"
        value={totals.orderValue}
        format={{ style: "currency", currency, maximumFractionDigits: 0 }}
        hint={totals.orders > 0 ? `From ${plural(totals.orders, "order")}` : "No orders yet"}
      />
      <Stat
        size="lg"
        label="Km per order"
        value={totals.kmPerOrder}
        format={{ maximumFractionDigits: 1, minimumFractionDigits: 1 }}
        unit="km"
        hint={`${totals.km.toFixed(1)} km on days out`}
      />
    </div>
  );
}

/** The quieter counts behind the headline, as one sentence rather than more boxes. */
function Funnel({ report }: { report: ReportView }) {
  const { interested, samples, skipped, unrecorded } = report.totals;
  const parts = [
    `${plural(interested, "lead")} interested`,
    `${plural(samples, "sample")} left`,
    `${plural(skipped, "visit")} skipped`,
  ];
  return (
    <p className="text-body text-fg-2">
      {parts.join(", ")}.
      {unrecorded > 0 ? (
        <span className="text-warning-text">
          {" "}
          {plural(unrecorded, "visit")} on past days {unrecorded === 1 ? "was" : "were"} never recorded.
        </span>
      ) : null}
    </p>
  );
}

function ChartSection({ report }: { report: ReportView }) {
  return (
    <section className="flex flex-col gap-3" aria-labelledby="report-daily">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="report-daily" className="text-title font-semibold text-fg">
          Visits by day
        </h2>
        <ul className="flex gap-4 text-small text-fg-2" aria-label="Chart key">
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px]" style={{ backgroundColor: PLANNED_FILL }} aria-hidden />
            Planned
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px]" style={{ backgroundColor: DONE_FILL }} aria-hidden />
            Done
          </li>
        </ul>
      </div>
      <div className="h-56 sm:h-64">
        <ReportChart daily={report.daily} />
      </div>
    </section>
  );
}

const BREAKDOWNS: { value: Breakdown; label: string; tableLabel: string }[] = [
  { value: "rep", label: "By rep", tableLabel: "Results by rep" },
  { value: "area", label: "By direction", tableLabel: "Results by direction from the office" },
  { value: "line", label: "By product line", tableLabel: "Results by product line" },
];

function BreakdownSection({ report }: { report: ReportView }) {
  const [tab, setTab] = React.useState<Breakdown>("rep");
  const rows = { rep: report.byRep, area: report.byArea, line: report.byLine };
  return (
    <section className="flex flex-col gap-3" aria-label="Breakdown">
      <Tabs value={tab} onValueChange={(value) => setTab(value as Breakdown)}>
        <TabsList>
          {BREAKDOWNS.map(({ value, label }) => (
            <Tab key={value} value={value} count={rows[value].length}>
              {label}
            </Tab>
          ))}
        </TabsList>
        {BREAKDOWNS.map(({ value, tableLabel }) => (
          <TabsPanel key={value} value={value} className="pt-2">
            <ReportTable rows={rows[value]} currency={report.currency} label={tableLabel} showKm={value === "rep"} />
            {value === "line" ? (
              <p className="pt-3 text-small text-fg-3">A lead that sells two product lines counts in both.</p>
            ) : null}
          </TabsPanel>
        ))}
      </Tabs>
    </section>
  );
}

/** How the field visits went over a period: what was done, what it sold, and who and where it came from. */
export function ReportsScreen({ report }: { report: ReportView }) {
  return (
    <div className="flex max-w-6xl flex-col gap-10 pt-2">
      <RangeBar report={report} />
      {report.totals.planned === 0 ? (
        <EmptyState
          align="start"
          title="No visits in this period"
          description="Reports count visits on days that have already come. Pick a longer period, or make a plan and record visits on the rep's route."
          action={
            <Button variant="primary" nativeButton={false} render={<Link href="/plans" />}>
              Go to plans
            </Button>
          }
        />
      ) : (
        <>
          <div className="flex flex-col gap-4">
            <Headline report={report} />
            <Funnel report={report} />
          </div>
          <ChartSection report={report} />
          <BreakdownSection report={report} />
        </>
      )}
    </div>
  );
}
