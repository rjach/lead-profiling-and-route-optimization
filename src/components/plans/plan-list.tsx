"use client";

import * as React from "react";
import Link from "next/link";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import type { PlanSummary } from "@/server/types";
import { ceilingShare, dayRange, formatCount, plural } from "./format";
import { DeletePlanDialog, RenamePlanDialog } from "./plan-dialogs";
import { PLAN_ROW_GRID } from "./plan-list-layout";

export type PlanListRow = {
  plan: PlanSummary;
  /** Streams in on its own, because a plan's reps come with its full view. */
  reps: React.ReactNode;
};

type OpenDialog = "rename" | "delete" | null;

/** Every plan, newest first, one line each that says what the plan achieves. */
export function PlanList({ rows }: { rows: readonly PlanListRow[] }) {
  return (
    <ul className="flex flex-col divide-y divide-line">
      {rows.map(({ plan, reps }) => (
        <PlanRow key={plan.id} plan={plan} reps={reps} />
      ))}
    </ul>
  );
}

function PlanRow({ plan, reps }: PlanListRow) {
  const [openDialog, setOpenDialog] = React.useState<OpenDialog>(null);
  const share = ceilingShare(plan.totals);
  return (
    <li className="relative py-1">
      <div className={`${PLAN_ROW_GRID} -mx-3 rounded-control px-3 transition-colors duration-quick hover:bg-hover`}>
        <div className="flex min-w-0 flex-col gap-0.5 max-lg:col-span-full max-lg:pr-10">
          <Link
            href={`/plans/${plan.id}`}
            className="truncate text-body font-medium text-fg outline-none after:absolute after:-inset-x-3 after:inset-y-1 after:rounded-control focus-visible:after:outline-2 focus-visible:after:outline-ring"
          >
            {plan.name}
          </Link>
          <span className="truncate text-small text-fg-3">
            {dayRange(plan.startDate, plan.endDate)}, {plural(plan.dayCount, "working day")}
          </span>
        </div>
        <div className="max-lg:order-last max-lg:justify-self-end">{reps}</div>
        <Outcome value={formatCount(plan.totals.visits)} label={plan.totals.visits === 1 ? "visit" : "visits"} />
        <Outcome value={formatCount(plan.totals.points)} label="points" />
        <Outcome value={share === null ? "None" : `${share}%`} label="of best possible" />
        <Progress plan={plan} />
      </div>
      <div className="absolute top-4 -right-1 lg:top-1/2 lg:-translate-y-1/2">
        <Menu>
          <MenuTrigger
            render={
              <IconButton label={`Actions for ${plan.name}`} size="sm" hideTooltip>
                <MoreHorizontal aria-hidden />
              </IconButton>
            }
          />
          <MenuContent align="end">
            <MenuItem icon={<Pencil aria-hidden />} onClick={() => setOpenDialog("rename")}>
              Rename
            </MenuItem>
            <MenuSeparator />
            <MenuItem tone="danger" icon={<Trash2 aria-hidden />} onClick={() => setOpenDialog("delete")}>
              Delete
            </MenuItem>
          </MenuContent>
        </Menu>
      </div>
      <RenamePlanDialog plan={plan} open={openDialog === "rename"} onOpenChange={(open) => setOpenDialog(open ? "rename" : null)} />
      <DeletePlanDialog plan={plan} open={openDialog === "delete"} onOpenChange={(open) => setOpenDialog(open ? "delete" : null)} />
    </li>
  );
}

function Outcome({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="font-mono text-body text-fg tabular">{value}</span>
      <span className="text-small text-fg-3">{label}</span>
    </div>
  );
}

function Progress({ plan: { progress, totals } }: { plan: PlanSummary }) {
  const done = progress.visited;
  const share = totals.visits > 0 ? done / totals.visits : 0;
  return (
    <div className="flex min-w-0 flex-col gap-2 max-lg:col-span-2">
      <span className="text-small text-fg-2">
        {done === 0 ? (
          "No visits done yet"
        ) : (
          <>
            <span className="font-mono tabular">{formatCount(done)}</span> of{" "}
            <span className="font-mono tabular">{formatCount(totals.visits)}</span> visits done
          </>
        )}
      </span>
      <span className="h-1 overflow-hidden rounded-full bg-fill-2" aria-hidden>
        <span
          className="motion-move block h-full origin-left rounded-full bg-accent transition-transform duration-medium ease-out"
          style={{ transform: `scaleX(${share})` }}
        />
      </span>
    </div>
  );
}
