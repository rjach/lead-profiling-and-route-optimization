"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./button";
import { cn } from "./cn";
import { IconButton } from "./icon-button";
import { Select, type SelectOption } from "./select";

/** Page numbers shown at most, ends and gaps included, so the bar never wraps on a laptop. */
const MAX_PAGE_ITEMS = 7;

export type PageItem = number | "gap";

export type PageSlice = {
  /** The page shown, 1-based, kept inside the pages there are. */
  page: number;
  pageCount: number;
  /** Index of the first row on the page, for `slice`. */
  start: number;
  /** Index after the last row on the page, for `slice`. */
  end: number;
};

/**
 * Which rows a page holds. A page past the end, such as one from an old link after leads were
 * filtered away, shows the last page instead of nothing.
 *
 * @param total - How many rows there are
 * @param page - The page asked for, 1-based
 * @param pageSize - Rows per page, at least 1
 */
export function slicePage(total: number, page: number, pageSize: number): PageSlice {
  const size = Math.max(1, Math.floor(pageSize));
  const pageCount = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pageCount);
  const start = (current - 1) * size;
  return { page: current, pageCount, start, end: Math.min(start + size, total) };
}

/**
 * The page numbers to show: always the first and the last, the pages either side of the current
 * one, and a gap where pages are skipped. Seven pages or fewer are all shown.
 *
 * @returns For example `[1, "gap", 4, 5, 6, "gap", 20]`
 */
export function pageItems(page: number, pageCount: number): PageItem[] {
  if (pageCount <= MAX_PAGE_ITEMS) return Array.from({ length: pageCount }, (_, index) => index + 1);
  // Near an end the window grows inward, so the bar keeps the same number of items.
  const nearStart = page <= 4;
  const nearEnd = page >= pageCount - 3;
  if (nearStart) return [1, 2, 3, 4, 5, "gap", pageCount];
  if (nearEnd) return [1, "gap", pageCount - 4, pageCount - 3, pageCount - 2, pageCount - 1, pageCount];
  return [1, "gap", page - 1, page, page + 1, "gap", pageCount];
}

export interface PaginationProps {
  /** 1-based, as `slicePage` returns it. */
  page: number;
  pageCount: number;
  pageSize: number;
  /** The choices for rows per page. */
  pageSizes: readonly number[];
  /** Rows across every page, for "1 to 50 of 213". */
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  /** What a row is, plural, for the range: "leads". */
  noun?: string;
  className?: string;
}

/**
 * A footer for a paged table: which rows are showing, rows per page, and the pages. Phones get
 * previous and next with "2 of 5"; wider screens also get the page numbers.
 */
export function Pagination({
  page,
  pageCount,
  pageSize,
  pageSizes,
  total,
  onPageChange,
  onPageSizeChange,
  noun = "rows",
  className,
}: PaginationProps) {
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  const sizeOptions = React.useMemo<SelectOption[]>(
    () => pageSizes.map((size) => ({ value: String(size), label: String(size) })),
    [pageSizes],
  );

  return (
    <nav aria-label="Pages" className={cn("flex items-center gap-x-4 gap-y-2 text-small text-fg-2 max-sm:flex-wrap", className)}>
      <p className="mr-auto" aria-live="polite">
        <span className="tabular font-mono text-fg">{first}</span> to <span className="tabular font-mono text-fg">{last}</span> of{" "}
        <span className="tabular font-mono text-fg">{total}</span> {noun}
      </p>
      <div className="flex items-center gap-2 max-sm:hidden">
        <span aria-hidden>Rows per page</span>
        <Select
          size="sm"
          aria-label="Rows per page"
          options={sizeOptions}
          value={String(pageSize)}
          onValueChange={(value) => onPageSizeChange(Number(value))}
          className="w-18"
        />
      </div>
      <div className="flex items-center gap-1">
        <IconButton size="sm" label="Previous page" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft aria-hidden />
        </IconButton>
        <ol className="flex items-center gap-0.5 max-md:hidden">
          {pageItems(page, pageCount).map((item, index) =>
            item === "gap" ? (
              <li key={`gap-${index}`} aria-hidden className="w-7 text-center text-fg-3">
                …
              </li>
            ) : (
              <li key={item}>
                <Button
                  size="sm"
                  variant={item === page ? "secondary" : "ghost"}
                  aria-current={item === page ? "page" : undefined}
                  aria-label={`Page ${item}`}
                  className="tabular min-w-7 px-1.5 font-mono"
                  onClick={() => onPageChange(item)}
                >
                  {item}
                </Button>
              </li>
            ),
          )}
        </ol>
        <span className="px-1 md:hidden">
          <span className="tabular font-mono text-fg">{page}</span> of <span className="tabular font-mono">{pageCount}</span>
        </span>
        <IconButton size="sm" label="Next page" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>
          <ChevronRight aria-hidden />
        </IconButton>
      </div>
    </nav>
  );
}
