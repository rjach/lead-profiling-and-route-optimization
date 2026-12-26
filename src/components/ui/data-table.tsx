"use client";

import * as React from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { TableVirtuoso, type TableComponents } from "react-virtuoso";
import { cn } from "./cn";
import { Skeleton } from "./skeleton";
import { BREAKPOINTS, useBreakpoint, type Breakpoint } from "./use-media-query";

export type SortDirection = "asc" | "desc";

export interface DataTableSort {
  columnId: string;
  direction: SortDirection;
}

export interface DataTableColumn<Row> {
  id: string;
  /** Header text, sentence case. Put units here: "Distance (km)". */
  header: React.ReactNode;
  /** Renders the cell. Truncate long text yourself with `truncate` and a tooltip. */
  cell: (row: Row, index: number) => React.ReactNode;
  /** Fixed width in px or any CSS width. Columns without one share the rest. */
  width?: number | string;
  /** Numbers go right, in both header and cells. */
  align?: "left" | "right";
  sortable?: boolean;
  /**
   * Narrowest breakpoint at which the column is rendered. Below it the column is left out of
   * the render entirely (hiding with CSS would keep its width in a fixed table layout).
   */
  minBreakpoint?: Breakpoint;
  /** The name column: full-strength text. Others are secondary. */
  primary?: boolean;
}

export interface DataTableProps<Row> {
  data: readonly Row[];
  columns: readonly DataTableColumn<Row>[];
  /** Stable key for a row. */
  getRowKey: (row: Row) => string;
  sort?: DataTableSort | null;
  /** Called with the next sort. The caller sorts the data. */
  onSortChange?: (sort: DataTableSort) => void;
  selectedKey?: string | null;
  /** Makes rows clickable and focusable; Enter activates. */
  onRowClick?: (row: Row) => void;
  /** Shows skeleton rows in place of data. */
  loading?: boolean;
  /** Shown under the header when there are no rows, usually an `EmptyState`. */
  empty?: React.ReactNode;
  /** Names the table for screen readers. */
  "aria-label": string;
  /** Size the table here. It needs a height: `h-full` in a flex column, or a fixed one. */
  className?: string;
  rowHeight?: number;
}

const DEFAULT_ROW_HEIGHT = 40;
const SKELETON_ROW_COUNT = 8;
const SKELETON_WIDTHS = ["72%", "48%", "60%", "40%", "66%"];

interface TableContext<Row> {
  ariaLabel: string;
  selectedKey: string | null | undefined;
  getRowKey: (row: Row) => string;
  onRowClick?: (row: Row) => void;
  rowHeight: number;
}

/** Columns that fit the current viewport. Narrow-screen columns are dropped, not hidden. */
function useVisibleColumns<Row>(columns: readonly DataTableColumn<Row>[]) {
  const matches: Record<Breakpoint, boolean> = {
    sm: useBreakpoint("sm"),
    md: useBreakpoint("md"),
    lg: useBreakpoint("lg"),
    xl: useBreakpoint("xl"),
  };
  return columns.filter((column) => !column.minBreakpoint || matches[column.minBreakpoint]);
}

function nextSort(current: DataTableSort | null | undefined, columnId: string): DataTableSort {
  if (current?.columnId !== columnId) return { columnId, direction: "asc" };
  return { columnId, direction: current.direction === "asc" ? "desc" : "asc" };
}

function ariaSortValue(sort: DataTableSort | null | undefined, columnId: string) {
  if (sort?.columnId !== columnId) return "none" as const;
  return sort.direction === "asc" ? ("ascending" as const) : ("descending" as const);
}

function toCssWidth(width: number | string | undefined) {
  return typeof width === "number" ? `${width}px` : width;
}

const cellPadding = "px-3 first:pl-4 last:pr-4";

function HeaderRow<Row>({
  columns,
  sort,
  onSortChange,
}: {
  columns: readonly DataTableColumn<Row>[];
  sort: DataTableSort | null | undefined;
  onSortChange?: (sort: DataTableSort) => void;
}) {
  return (
    <tr>
      {columns.map((column) => {
        const active = sort?.columnId === column.id;
        const SortIcon = active && sort?.direction === "desc" ? ArrowDown : ArrowUp;
        return (
          <th
            key={column.id}
            scope="col"
            aria-sort={column.sortable ? ariaSortValue(sort, column.id) : undefined}
            style={{ width: toCssWidth(column.width) }}
            className={cn(
              "h-9 border-b border-line bg-(--table-bg) text-small font-medium whitespace-nowrap text-fg-2",
              cellPadding,
              column.align === "right" ? "text-right" : "text-left",
            )}
          >
            {column.sortable ? (
              <button
                type="button"
                onClick={() => onSortChange?.(nextSort(sort, column.id))}
                className={cn(
                  "group/sort focus-ring -mx-1.5 inline-flex h-7 items-center gap-1 rounded-inner px-1.5 transition-colors duration-quick hover:bg-hover hover:text-fg",
                  column.align === "right" && "flex-row-reverse",
                  active && "text-fg",
                )}
              >
                {column.header}
                <SortIcon
                  aria-hidden
                  className={cn(
                    "size-3.5 transition-opacity duration-quick",
                    active ? "opacity-100" : "opacity-0 group-hover/sort:opacity-50 group-focus-visible/sort:opacity-50",
                  )}
                />
              </button>
            ) : (
              column.header
            )}
          </th>
        );
      })}
    </tr>
  );
}

const cellClass = (column: { align?: "left" | "right"; primary?: boolean }) =>
  cn(
    "border-b border-line text-body",
    cellPadding,
    column.align === "right" ? "text-right font-mono tabular" : "text-left",
    column.primary ? "font-medium text-fg" : "text-fg-2",
  );

/* Virtuoso needs component identities that never change, so they live at module level and read from context. */
const VIRTUOSO_COMPONENTS: TableComponents<unknown, TableContext<unknown>> = {
  Table: ({ context, style, ...props }) => (
    <table
      aria-label={context.ariaLabel}
      style={{ ...style, tableLayout: "fixed" }}
      className="w-full border-separate border-spacing-0"
      {...props}
    />
  ),
  TableRow: ({ context, item, style, ...props }) => {
    const clickable = Boolean(context.onRowClick);
    const selected = context.selectedKey != null && context.getRowKey(item) === context.selectedKey;
    return (
      <tr
        style={{ ...style, height: context.rowHeight }}
        aria-selected={context.selectedKey !== undefined ? selected : undefined}
        tabIndex={clickable ? 0 : undefined}
        onClick={clickable ? () => context.onRowClick?.(item) : undefined}
        onKeyDown={
          clickable
            ? (event) => {
                if (event.key !== "Enter" || event.target !== event.currentTarget) return;
                context.onRowClick?.(item);
              }
            : undefined
        }
        className={cn(
          "outline-none transition-colors duration-micro",
          clickable && "cursor-pointer hover:bg-hover",
          "focus-visible:bg-hover focus-visible:shadow-[inset_2px_0_0_var(--accent)]",
          selected && "bg-accent-subtle hover:bg-accent-subtle",
        )}
        {...props}
      />
    );
  },
};

/**
 * A virtualised table for long lists (react-virtuoso). Header stays put, sortable columns set
 * `aria-sort`, rows have hover and selected states, and columns marked with `minBreakpoint`
 * are left out on narrower screens.
 */
export function DataTable<Row>({
  data,
  columns,
  getRowKey,
  sort,
  onSortChange,
  selectedKey,
  onRowClick,
  loading = false,
  empty,
  className,
  rowHeight = DEFAULT_ROW_HEIGHT,
  "aria-label": ariaLabel,
}: DataTableProps<Row>) {
  const visibleColumns = useVisibleColumns(columns);
  const context = React.useMemo<TableContext<Row>>(
    () => ({ ariaLabel, selectedKey, getRowKey, onRowClick, rowHeight }),
    [ariaLabel, selectedKey, getRowKey, onRowClick, rowHeight],
  );
  const header = <HeaderRow columns={visibleColumns} sort={sort} onSortChange={onSortChange} />;
  const wrapperClass = cn("relative min-h-0 w-full [--table-bg:var(--bg)]", className);

  if (loading || data.length === 0) {
    return (
      <div className={cn(wrapperClass, "overflow-auto")} aria-busy={loading}>
        <table aria-label={ariaLabel} className="w-full table-fixed border-separate border-spacing-0">
          <thead>{header}</thead>
          {loading ? (
            <tbody>
              {Array.from({ length: SKELETON_ROW_COUNT }, (_, rowIndex) => (
                <tr key={rowIndex} style={{ height: rowHeight }}>
                  {visibleColumns.map((column, columnIndex) => (
                    <td key={column.id} className={cellClass(column)}>
                      <Skeleton
                        className={cn("h-3", column.align === "right" && "ml-auto")}
                        style={{ width: SKELETON_WIDTHS[(rowIndex + columnIndex) % SKELETON_WIDTHS.length] }}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ) : null}
        </table>
        {!loading && empty ? <div className="px-4 py-10">{empty}</div> : null}
      </div>
    );
  }

  return (
    // Virtuoso sets its own inline height, so the size classes go on a wrapper.
    <div className={wrapperClass}>
      <TableVirtuoso
        style={{ height: "100%" }}
        data={data}
        context={context as TableContext<unknown>}
        components={VIRTUOSO_COMPONENTS}
        computeItemKey={(_, row) => getRowKey(row as Row)}
        fixedItemHeight={rowHeight}
        fixedHeaderContent={() => header}
        itemContent={(index, row) =>
          visibleColumns.map((column) => (
            <td key={column.id} className={cn(cellClass(column), "overflow-hidden")}>
              {column.cell(row as Row, index)}
            </td>
          ))
        }
      />
    </div>
  );
}

export { BREAKPOINTS };
