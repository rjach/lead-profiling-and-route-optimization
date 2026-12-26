"use client";

import type { PlanView } from "@/server/types";
import { cn } from "@/components/ui/cn";
import { useBreakpoint } from "@/components/ui/use-media-query";
import { formatCount, formatKm } from "./format";
import { RepAvatar } from "./rep-identity";

type Row = { visits: number; points: number; km: number; highVisits: number; daysWorked: number };

const cellClass = "py-2.5 pl-3 text-right font-mono tabular";
const headClass = "pb-2 pl-3 text-right font-medium";

const COLUMNS: { header: string; wideOnly?: boolean; read: (row: Row) => string }[] = [
  { header: "Visits", read: (row) => formatCount(row.visits) },
  { header: "Points", read: (row) => formatCount(row.points) },
  { header: "High priority", read: (row) => formatCount(row.highVisits) },
  { header: "Km", wideOnly: true, read: (row) => formatKm(row.km) },
  { header: "Days worked", wideOnly: true, read: (row) => formatCount(row.daysWorked) },
];

const sumRows = (rows: Row[]): Row =>
  rows.reduce(
    (sum, row) => ({
      visits: sum.visits + row.visits,
      points: sum.points + row.points,
      km: sum.km + row.km,
      highVisits: sum.highVisits + row.highVisits,
      daysWorked: sum.daysWorked + row.daysWorked,
    }),
    { visits: 0, points: 0, km: 0, highVisits: 0, daysWorked: 0 },
  );

/** Shows whether the work is shared fairly. */
export function RepTotalsTable({ plan }: { plan: PlanView }) {
  const isWide = useBreakpoint("sm");
  const columns = COLUMNS.filter((column) => isWide || !column.wideOnly);
  const totalsById = new Map(plan.repTotals.map((totals) => [totals.repId, totals]));
  return (
    <section aria-labelledby="rep-totals-title" className="flex flex-col gap-3">
      <h2 id="rep-totals-title" className="text-title font-semibold text-fg">
        Work per rep
      </h2>
      <table className="w-full text-body">
        <thead className="text-small text-fg-3">
          <tr className="border-b border-line">
            <th scope="col" className={cn(headClass, "pl-0 text-left")}>
              Rep
            </th>
            {columns.map(({ header }) => (
              <th key={header} scope="col" className={headClass}>
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-fg-2">
          {plan.reps.map((rep) => {
            const totals = totalsById.get(rep.id);
            return (
              <tr key={rep.id} className="border-b border-line">
                <th scope="row" className="py-2.5 text-left font-medium text-fg">
                  <span className="flex items-center gap-2.5">
                    <RepAvatar rep={rep} size="sm" aria-hidden />
                    {rep.name}
                  </span>
                </th>
                {columns.map(({ header, read }) => (
                  <td key={header} className={cellClass}>
                    {totals ? read(totals) : "0"}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
        {plan.reps.length > 1 ? (
          <tfoot className="font-medium text-fg">
            <tr>
              <th scope="row" className="py-2.5 text-left">
                Everyone
              </th>
              {columns.map(({ header, read }) => (
                <td key={header} className={cellClass}>
                  {read(sumRows(plan.repTotals))}
                </td>
              ))}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </section>
  );
}
