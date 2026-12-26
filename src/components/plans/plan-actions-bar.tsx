"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { toast } from "@/components/ui/toaster";
import { replanRemaining } from "@/server/plan-actions";
import type { PlanView, ReplanResult } from "@/server/types";
import { plural } from "./format";
import { DeletePlanDialog, RenamePlanDialog } from "./plan-dialogs";

export const REPLAN_LABEL = "Re-plan remaining days";

function describeReplan({ moved, added }: ReplanResult): string {
  if (moved === 0 && added === 0) return "Every open visit was already in its best place.";
  const parts = [
    moved > 0 ? `${plural(moved, "visit")} moved to another day or rep` : null,
    added > 0 ? `${plural(added, "lead")} added` : null,
  ];
  return `${parts.filter(Boolean).join(", ")}.`;
}

type OpenState = { open: boolean; onOpenChange: (open: boolean) => void };

function ReplanDialog({ planId, ...openState }: OpenState & { planId: string }) {
  const handleConfirm = async () => {
    try {
      const result = await replanRemaining(planId);
      if (result.ok) toast.success("Remaining days planned again", { description: describeReplan(result.data) });
      else toast.error("The plan was not changed", { description: result.error });
    } catch {
      toast.error("The plan was not changed", { description: "Check your connection and try again." });
    }
  };
  return (
    <AlertDialog
      {...openState}
      tone="default"
      title="Plan the remaining days again?"
      description="Open visits from today on may move to another day or rep, and skipped ones get a new slot. Past days, finished visits and leads that said no stay as they are. This can take up to 20 seconds."
      confirmLabel="Re-plan days"
      onConfirm={handleConfirm}
    />
  );
}

export interface PlanActionsBarProps {
  plan: PlanView;
  /** Held by the screen, because the command palette opens it too. */
  replanOpen: boolean;
  onReplanOpenChange: (open: boolean) => void;
}

export function PlanActionsBar({ plan, replanOpen, onReplanOpenChange }: PlanActionsBarProps) {
  const router = useRouter();
  const [openDialog, setOpenDialog] = React.useState<"rename" | "delete" | null>(null);
  return (
    <>
      <Button size="sm" className="max-md:hidden" leadingIcon={<RefreshCw aria-hidden />} onClick={() => onReplanOpenChange(true)}>
        {REPLAN_LABEL}
      </Button>
      <Menu>
        <MenuTrigger
          render={
            <IconButton label="Plan actions" size="sm" hideTooltip>
              <MoreHorizontal aria-hidden />
            </IconButton>
          }
        />
        <MenuContent align="end">
          <MenuItem className="md:hidden" icon={<RefreshCw aria-hidden />} onClick={() => onReplanOpenChange(true)}>
            {REPLAN_LABEL}
          </MenuItem>
          <MenuItem icon={<Pencil aria-hidden />} onClick={() => setOpenDialog("rename")}>
            Rename
          </MenuItem>
          <MenuSeparator />
          <MenuItem tone="danger" icon={<Trash2 aria-hidden />} onClick={() => setOpenDialog("delete")}>
            Delete
          </MenuItem>
        </MenuContent>
      </Menu>
      <ReplanDialog planId={plan.id} open={replanOpen} onOpenChange={onReplanOpenChange} />
      <RenamePlanDialog plan={plan} open={openDialog === "rename"} onOpenChange={(open) => setOpenDialog(open ? "rename" : null)} />
      <DeletePlanDialog
        plan={plan}
        open={openDialog === "delete"}
        onOpenChange={(open) => setOpenDialog(open ? "delete" : null)}
        onDeleted={() => router.replace("/plans")}
      />
    </>
  );
}
