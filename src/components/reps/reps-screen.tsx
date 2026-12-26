"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { UserPlus } from "lucide-react";
import { RepsSketch } from "@/components/shell/empty-visuals";
import { COMMAND_IDS, useRegisterCommands, type Command } from "@/components/shell/commands";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/toaster";
import { addSampleReps, deleteRep, setRepActive } from "@/server/rep-actions";
import type { ActionResult } from "@/server/result";
import type { RepView } from "@/server/types";
import { AddRepButton, closeAddRep, openAddRep } from "./add-rep";
import { RepFormDialog } from "./rep-form-dialog";
import { RepList } from "./rep-list";
import { RepListHeader } from "./rep-grid";
import { RepsIntro } from "./reps-intro";

const UNREACHABLE = "We could not reach the server. Check your connection and try again.";

/** Runs an action and says so when it fails, including when the request never arrives. */
async function runAction<T>(action: () => Promise<ActionResult<T>>): Promise<boolean> {
  try {
    const result = await action();
    if (!result.ok) toast.error(result.error);
    return result.ok;
  } catch {
    toast.error(UNREACHABLE);
    return false;
  }
}

function describeDeletion({ plannedVisits, doneVisits }: RepView): string {
  if (plannedVisits + doneVisits === 0) return "They have no visits on any plan, so no plan changes. This cannot be undone.";
  const planned =
    plannedVisits > 0
      ? `${plannedVisits} planned ${plannedVisits === 1 ? "visit stays" : "visits stay"} on the calendar under “Removed rep”, with nobody to make ${plannedVisits === 1 ? "it" : "them"} until you replan.`
      : "";
  const done =
    doneVisits > 0 ? `${doneVisits} finished ${doneVisits === 1 ? "visit stays" : "visits stay"} on record without a name.` : "";
  return [planned, done, "This cannot be undone. To keep the name, switch the rep off instead."].filter(Boolean).join(" ");
}

function useAddRepCommand() {
  const commands = React.useMemo<Command[]>(
    () => [
      {
        id: COMMAND_IDS.addRep,
        label: "Add rep",
        icon: UserPlus,
        keywords: ["create", "sales", "person", "team"],
        run: openAddRep,
      },
    ],
    [],
  );
  useRegisterCommands(commands);
}

function EmptyTeam() {
  const [adding, startAdding] = React.useTransition();
  const addSamples = () =>
    startAdding(async () => {
      if (await runAction(addSampleReps)) toast.success("3 sample reps added");
    });
  return (
    <EmptyState
      className="pt-10 md:pt-16"
      visual={<RepsSketch />}
      title="No reps yet"
      description="Add the people who make the visits. Each rep gets a colour, and that colour marks their stops on the map and their days on the calendar."
      action={<AddRepButton />}
      secondaryAction={
        <Button variant="ghost" loading={adding} onClick={addSamples}>
          Add 3 sample reps
        </Button>
      }
    />
  );
}

/** The team: list, add and edit dialog, delete confirmation. */
export function RepsScreen({ reps }: { reps: readonly RepView[] }) {
  useAddRepCommand();
  const isAdding = useSearchParams().get("new") === "1";
  // The rep stays set while its dialog closes, so the text does not change on the way out.
  const [editing, setEditing] = React.useState<{ rep: RepView; open: boolean } | null>(null);
  const [deleting, setDeleting] = React.useState<{ rep: RepView; open: boolean } | null>(null);
  const [, startTransition] = React.useTransition();
  const [shownReps, setShownActive] = React.useOptimistic(
    reps,
    (current, change: { id: string; active: boolean }) =>
      current.map((rep) => (rep.id === change.id ? { ...rep, active: change.active } : rep)),
  );

  const changeActive = (rep: RepView, active: boolean) =>
    startTransition(async () => {
      setShownActive({ id: rep.id, active });
      await runAction(() => setRepActive(rep.id, active));
    });

  const confirmDelete = async () => {
    if (!deleting) return;
    if (await runAction(() => deleteRep(deleting.rep.id))) toast.success(`${deleting.rep.name} deleted`);
  };

  return (
    <>
      {shownReps.length === 0 ? (
        <EmptyTeam />
      ) : (
        <div className="flex max-w-4xl flex-col gap-6 pt-2">
          <RepsIntro />
          <div>
            <RepListHeader />
            <RepList
              reps={shownReps}
              onActiveChange={changeActive}
              onEdit={(rep) => setEditing({ rep, open: true })}
              onDelete={(rep) => setDeleting({ rep, open: true })}
            />
          </div>
        </div>
      )}
      <RepFormDialog open={isAdding} onOpenChange={(open) => (open ? openAddRep() : closeAddRep())} rep={null} reps={reps} />
      {editing ? (
        <RepFormDialog
          open={editing.open}
          onOpenChange={(open) => setEditing({ ...editing, open })}
          rep={editing.rep}
          reps={reps}
        />
      ) : null}
      {deleting ? (
        <AlertDialog
          open={deleting.open}
          onOpenChange={(open) => setDeleting({ ...deleting, open })}
          title={`Delete ${deleting.rep.name}?`}
          description={describeDeletion(deleting.rep)}
          confirmLabel="Delete rep"
          onConfirm={confirmDelete}
        />
      ) : null}
    </>
  );
}
