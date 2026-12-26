import { cn } from "@/components/ui/cn";

/** Columns shared by the header, the rows and the skeleton: rep, phone, planned, done, active, menu. */
export const REP_GRID_CLASS =
  "grid grid-cols-[minmax(0,1fr)_2.5rem_1.75rem] items-center gap-x-3 lg:grid-cols-[minmax(0,1fr)_10rem_4.5rem_4rem_4rem_1.75rem] lg:gap-x-4";

/** Column names. Hidden from screen readers because every row names its own values. */
export function RepListHeader() {
  return (
    <div aria-hidden className={cn(REP_GRID_CLASS, "pb-1 text-caption text-fg-3")}>
      <span>Rep</span>
      <span className="max-lg:hidden">Phone</span>
      <span className="text-right max-lg:hidden">Planned</span>
      <span className="text-right max-lg:hidden">Done</span>
      <span className="text-right">Active</span>
      <span />
    </div>
  );
}
