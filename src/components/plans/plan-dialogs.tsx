"use client";

import * as React from "react";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { deletePlan, renamePlan } from "@/server/plan-actions";
import type { PlanSummary } from "@/server/types";
import { plural } from "./format";

type OpenState = { open: boolean; onOpenChange: (open: boolean) => void };

const CONNECTION_HINT = "Check your connection and try again.";

/** Says what is lost, with a line about finished visits only when there are some. */
function describeLoss({ totals, progress }: Pick<PlanSummary, "totals" | "progress">): string {
  const marked = progress.visited + progress.skipped + progress.notInterested;
  const routes = `All ${plural(totals.visits, "visit")} and their routes are removed`;
  const history = marked > 0 ? `, including what was recorded on ${plural(marked, "visit")}` : "";
  return `${routes}${history}. Leads and reps stay. This cannot be undone.`;
}

/**
 * @param onDeleted - Runs after the plan is gone, for example to leave its page
 */
export function DeletePlanDialog({
  plan,
  onDeleted,
  ...openState
}: OpenState & { plan: Pick<PlanSummary, "id" | "name" | "totals" | "progress">; onDeleted?: () => void }) {
  const handleConfirm = async () => {
    try {
      const result = await deletePlan(plan.id);
      if (!result.ok) {
        toast.error("The plan was not deleted", { description: result.error });
        return;
      }
      toast.success(`${plan.name} deleted`);
      onDeleted?.();
    } catch {
      toast.error("The plan was not deleted", { description: CONNECTION_HINT });
    }
  };
  return (
    <AlertDialog
      {...openState}
      title={`Delete ${plan.name}?`}
      description={describeLoss(plan)}
      confirmLabel="Delete plan"
      cancelLabel="Keep plan"
      onConfirm={handleConfirm}
    />
  );
}

export function RenamePlanDialog({
  plan,
  open,
  onOpenChange,
}: OpenState & { plan: Pick<PlanSummary, "id" | "name"> }) {
  const formId = React.useId();
  const nameInput = React.useRef<HTMLInputElement>(null);
  const [error, setError] = React.useState<string>();
  const [saving, startSaving] = React.useTransition();

  const handleOpenChange = (next: boolean) => {
    setError(undefined);
    onOpenChange(next);
  };

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    if (name === plan.name) return handleOpenChange(false);
    startSaving(async () => {
      try {
        const result = await renamePlan(plan.id, name);
        if (result.ok) handleOpenChange(false);
        else setError(result.error);
      } catch {
        setError(`The name was not saved. ${CONNECTION_HINT}`);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        title="Rename plan"
        initialFocus={nameInput}
        footer={
          <>
            <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
            <Button variant="primary" type="submit" form={formId} loading={saving}>
              Save name
            </Button>
          </>
        }
      >
        <form id={formId} onSubmit={handleSubmit} noValidate>
          <Field label="Plan name" error={error}>
            <Input
              ref={nameInput}
              name="name"
              defaultValue={plan.name}
              placeholder="First week of January"
              autoComplete="off"
              onFocus={(event) => event.currentTarget.select()}
              onChange={() => setError(undefined)}
            />
          </Field>
        </form>
      </DialogContent>
    </Dialog>
  );
}
