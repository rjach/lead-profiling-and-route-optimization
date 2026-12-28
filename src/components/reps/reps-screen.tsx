"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { UserPlus } from "lucide-react";
import { RepsSketch } from "@/components/shell/empty-visuals";
import { COMMAND_IDS, useRegisterCommands, type Command } from "@/components/shell/commands";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/toaster";
import { deleteRep, revokeRepAccess, setRepActive } from "@/server/rep-actions";
import type { ActionResult } from "@/server/result";
import type { PendingInviteView, RepView, TeamPresence } from "@/server/types";
import { AddRepButton, closeAddRep, openAddRep } from "./add-rep";
import { AddRepDialog } from "./add-rep-dialog";
import { PendingInvites } from "./pending-invites";
import { RepAccessDialog, type AccessMode } from "./rep-access-dialog";
import { RepDetailDrawer, signInState } from "./rep-detail-drawer";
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

function describeDeletion(rep: RepView): string {
  const { plannedVisits, doneVisits } = rep;
  const login = rep.account ? `Their login ${rep.account.email} stops working at once. ` : "";
  if (plannedVisits + doneVisits === 0) return `${login}They have no visits on any plan, so no plan changes. This cannot be undone.`;
  const planned =
    plannedVisits > 0
      ? `${plannedVisits} planned ${plannedVisits === 1 ? "visit stays" : "visits stay"} on the calendar under “Removed rep”, with nobody to make ${plannedVisits === 1 ? "it" : "them"} until you replan.`
      : "";
  const done =
    doneVisits > 0 ? `${doneVisits} finished ${doneVisits === 1 ? "visit stays" : "visits stay"} on record without a name.` : "";
  return [login.trim(), planned, done, "This cannot be undone. To keep the name, switch the rep off instead."].filter(Boolean).join(" ");
}

function useAddRepCommand() {
  const commands = React.useMemo<Command[]>(
    () => [
      {
        id: COMMAND_IDS.addRep,
        label: "Add rep",
        icon: UserPlus,
        keywords: ["invite", "create", "sales", "person", "team", "email", "login", "password"],
        run: openAddRep,
      },
    ],
    [],
  );
  useRegisterCommands(commands);
}

function EmptyTeam({ invites }: { invites: readonly PendingInviteView[] }) {
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <EmptyState
        className="pt-10 md:pt-16"
        visual={<RepsSketch />}
        title={invites.length > 0 ? "No one has joined yet" : "No reps yet"}
        description="Add the people who make the visits. You make each one an email and password, send it to them, and they sign in on their phone to see their routes. Each gets a colour that marks their stops on the map and their days on the calendar."
        action={<AddRepButton />}
      />
      <PendingInvites invites={invites} />
    </div>
  );
}

/** The team: invites waiting for an answer, the list, the invite and edit dialogs, delete confirmation. */
interface RepsScreenProps {
  reps: readonly RepView[];
  invites: readonly PendingInviteView[];
  /** Who has Rounds open, read fresh on every refresh. */
  presence?: TeamPresence;
}

export function RepsScreen({ reps, invites, presence }: RepsScreenProps) {
  useAddRepCommand();
  const isAdding = useSearchParams().get("new") === "1";
  // The rep stays set while its dialog closes, so the text does not change on the way out.
  const [editing, setEditing] = React.useState<{ rep: RepView; open: boolean } | null>(null);
  const [deleting, setDeleting] = React.useState<{ rep: RepView; open: boolean } | null>(null);
  const [access, setAccess] = React.useState<{ rep: RepView; mode: AccessMode; open: boolean } | null>(null);
  const [revoking, setRevoking] = React.useState<{ rep: RepView; open: boolean } | null>(null);
  // Only the id is kept, so the panel shows fresh numbers when the list refreshes underneath it.
  const [viewing, setViewing] = React.useState<{ id: string; open: boolean } | null>(null);
  const viewedRep = viewing ? reps.find((rep) => rep.id === viewing.id) : undefined;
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
    const withdrawing = signInState(deleting.rep) === "waiting";
    if (await runAction(() => deleteRep(deleting.rep.id))) {
      toast.success(withdrawing ? `Invite for ${deleting.rep.name} withdrawn` : `${deleting.rep.name} removed from the team`);
      setViewing(null);
    }
  };

  const confirmRevoke = async () => {
    if (!revoking) return;
    if (await runAction(() => revokeRepAccess(revoking.rep.id))) toast.success(`${revoking.rep.name} can no longer sign in`);
  };

  return (
    <>
      {shownReps.length === 0 ? (
        <EmptyTeam invites={invites} />
      ) : (
        <div className="flex max-w-4xl flex-col gap-6 pt-2">
          <RepsIntro />
          <PendingInvites invites={invites} />
          <div>
            <RepListHeader />
            <RepList
              reps={shownReps}
              presence={presence}
              onActiveChange={changeActive}
              onEdit={(rep) => setEditing({ rep, open: true })}
              onDelete={(rep) => setDeleting({ rep, open: true })}
              onAccess={(rep, mode) => setAccess({ rep, mode, open: true })}
              onRevokeAccess={(rep) => setRevoking({ rep, open: true })}
              onOpen={(rep) => setViewing({ id: rep.id, open: true })}
            />
          </div>
        </div>
      )}
      <AddRepDialog open={isAdding} onOpenChange={(open) => (open ? openAddRep() : closeAddRep())} />
      {viewing && viewedRep ? (
        <RepDetailDrawer
          rep={viewedRep}
          open={viewing.open}
          onOpenChange={(open) => setViewing({ ...viewing, open })}
          onAccess={(rep, mode) => setAccess({ rep, mode, open: true })}
          onRemove={(rep) => setDeleting({ rep, open: true })}
          presence={presence}
        />
      ) : null}
      {editing ? (
        <RepFormDialog
          open={editing.open}
          onOpenChange={(open) => setEditing({ ...editing, open })}
          rep={editing.rep}
          reps={reps}
        />
      ) : null}
      {access ? (
        <RepAccessDialog rep={access.rep} mode={access.mode} open={access.open} onOpenChange={(open) => setAccess({ ...access, open })} />
      ) : null}
      {revoking ? (
        <AlertDialog
          open={revoking.open}
          onOpenChange={(open) => setRevoking({ ...revoking, open })}
          title={`Remove the login for ${revoking.rep.name}?`}
          description={`${revoking.rep.account?.email ?? "Their login"} is deleted and they are signed out on every device. They stay on the team, and their visits and plans stay as they are. You can give them a login again later.`}
          confirmLabel="Remove login"
          onConfirm={confirmRevoke}
        />
      ) : null}
      {deleting ? (
        <AlertDialog
          open={deleting.open}
          onOpenChange={(open) => setDeleting({ ...deleting, open })}
          title={
            signInState(deleting.rep) === "waiting"
              ? `Withdraw the invite for ${deleting.rep.name}?`
              : `Remove ${deleting.rep.name} from the team?`
          }
          description={describeDeletion(deleting.rep)}
          confirmLabel={signInState(deleting.rep) === "waiting" ? "Withdraw invite" : "Remove from team"}
          onConfirm={confirmDelete}
        />
      ) : null}
    </>
  );
}
