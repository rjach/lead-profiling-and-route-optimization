"use client";

import * as React from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { formatCount, formatKm } from "@/components/plans/format";
import { formatMoney } from "@/lib/money";
import type { ReportRow } from "@/server/types";
import { formatConversion } from "./report-format";

type SortKey = "label" | "done" | "orders" | "conversion" | "orderValue" | "kmPerOrder";
type Sort = { key: SortKey; direction: "asc" | "desc" };

interface Column {
  key: SortKey;
  header: string;
  align: "left" | "right";
  /** Left out below this width, so a phone shows the columns that matter without scrolling sideways. */
  wideOnly?: boolean;
  value: (row: ReportRow) => number | string | null;
  cell: (row: ReportRow, currency: string) => React.ReactNode;
}

const kmPerOrder = (row: ReportRow) => (row.km !== null && row.orders > 0 ? row.km / row.orders : null);

const COLUMNS: Column[] = [
  { key: "label", header: "Name", align: "left", value: (row) => row.label, cell: (row) => row.label },
  {
    key: "done",
    header: "Visits done",
    align: "right",
    value: (row) => row.done,
    cell: (row) => (
      <>
        {formatCount(row.done)}
        <span className="text-fg-3"> of {formatCount(row.planned)}</span>
      </>
    ),
  },
  { key: "orders", header: "Orders", align: "right", value: (row) => row.orders, cell: (row) => formatCount(row.orders) },
  {
    key: "conversion",
    header: "Conversion",
    align: "right",
    wideOnly: true,
    value: (row) => row.conversion,
    cell: (row) => formatConversion(row.conversion),
  },
  {
    key: "orderValue",
    header: "Order value",
    align: "right",
    value: (row) => row.orderValue,
    cell: (row, currency) => (row.orderValue > 0 ? formatMoney(row.orderValue, currency) : <span className="text-fg-3">None</span>),
  },
];

const KM_COLUMN: Column = {
  key: "kmPerOrder",
  header: "Km per order",
  align: "right",
  wideOnly: true,
  value: kmPerOrder,
  cell: (row) => {
    const value = kmPerOrder(row);
    return value === null ? <span className="text-fg-3">No orders</span> : formatKm(value);
  },
};

/** Missing values sort last whichever way, so "None yet" rows never crowd the top. */
function compare(a: number | string | null, b: number | string | null, direction: Sort["direction"]): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  const order = typeof a === "string" ? a.localeCompare(String(b)) : a - Number(b);
  return direction === "asc" ? order : -order;
}

interface ReportTableProps {
  rows: ReportRow[];
  currency: string;
  /** Names the table for screen readers: "Results by rep". */
  label: string;
  /** Only reps own whole days, so only they get km per order. */
  showKm: boolean;
}

/** One group per row, sortable by any column. Starts with the largest order value first. */
export function ReportTable({ rows, currency, label, showKm }: ReportTableProps) {
  const [sort, setSort] = React.useState<Sort | null>(null);
  const columns = React.useMemo(() => (showKm ? [...COLUMNS, KM_COLUMN] : COLUMNS), [showKm]);
  const sorted = React.useMemo(() => {
    if (!sort) return rows;
    const column = columns.find((each) => each.key === sort.key);
    return column ? [...rows].sort((a, b) => compare(column.value(a), column.value(b), sort.direction)) : rows;
  }, [rows, sort, columns]);

  const toggle = (key: SortKey) =>
    setSort((current) =>
      current?.key === key
        ? { key, direction: current.direction === "desc" ? "asc" : "desc" }
        : { key, direction: key === "label" ? "asc" : "desc" },
    );

  return (
    <table className="w-full text-body" aria-label={label}>
      <thead>
        <tr className="border-b border-line">
          {columns.map((column) => {
            const active = sort?.key === column.key ? sort.direction : null;
            const Arrow = active === "asc" ? ArrowUp : ArrowDown;
            return (
              <th
                key={column.key}
                scope="col"
                aria-sort={active === "asc" ? "ascending" : active === "desc" ? "descending" : "none"}
                className={cn("py-2 font-normal", column.wideOnly && "max-md:hidden", column.align === "right" ? "text-right" : "text-left")}
              >
                <button
                  type="button"
                  onClick={() => toggle(column.key)}
                  className={cn(
                    "focus-ring touch-target inline-flex items-center gap-1 rounded-inner text-small text-fg-3 transition-colors duration-quick hover:text-fg",
                    active && "text-fg",
                    column.align === "right" && "flex-row-reverse",
                  )}
                >
                  {column.header}
                  <Arrow className={cn("size-3.5", !active && "invisible")} aria-hidden />
                </button>
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {sorted.map((row) => (
          <tr key={row.key} className="border-b border-line last:border-b-0">
            {columns.map((column) => (
              <td
                key={column.key}
                className={cn(
                  "py-2.5",
                  column.wideOnly && "max-md:hidden",
                  column.align === "right" ? "pl-4 text-right font-mono tabular" : "pr-4 font-medium text-fg",
                )}
              >
                {column.cell(row, currency)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
