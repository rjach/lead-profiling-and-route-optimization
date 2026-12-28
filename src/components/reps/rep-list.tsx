"use client";

import { Eye, KeyRound, MoreHorizontal, Pencil, Smartphone, UserMinus, UserX } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { IconButton } from "@/components/ui/icon-button";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { Switch } from "@/components/ui/switch";
import type { RepView, TeamPresence } from "@/server/types";
import type { AccessMode } from "./rep-access-dialog";
import { RepAvatar } from "./rep-avatar";
import { REP_GRID_CLASS } from "./rep-grid";
import { SignInPill, signInState } from "./rep-detail-drawer";

interface RepRowProps {
  rep: RepView;
  onEdit: (rep: RepView) => void;
  onDelete: (rep: RepView) => void;
  onActiveChange: (rep: RepView, active: boolean) => void;
  onAccess: (rep: RepView, mode: AccessMode) => void;
  onRevokeAccess: (rep: RepView) => void;
  onOpen: (rep: RepView) => void;
  presence?: TeamPresence;
}

/** The rep's sign-in email under their name. When they were last active is in the pill beside it. */
function accessSummary({ account }: RepView): string {
  return account ? account.email : "No login";
}

const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

function PhoneLink({ rep, className }: { rep: RepView; className?: string }) {
  if (!rep.phone) return <span className={cn("text-small text-fg-3", className)}>No phone</span>;
  return (
    <a
      href={telHref(rep.phone)}
      aria-label={`Call ${rep.name} on ${rep.phone}`}
      className={cn(
        "touch-target focus-ring w-fit rounded-inner font-mono text-small whitespace-nowrap text-fg-2 underline decoration-transparent underline-offset-3 transition-colors duration-quick tabular hover:text-fg hover:decoration-line-hover",
        className,
      )}
    >
      {rep.phone}
    </a>
  );
}

function RepRow({ rep, onEdit, onDelete, onActiveChange, onAccess, onRevokeAccess, onOpen, presence }: RepRowProps) {
  const neverSignedIn = signInState(rep) === "waiting";
  return (
    <li className={cn(REP_GRID_CLASS, "-mx-3 min-h-14 rounded-control px-3 py-2.5 transition-colors duration-quick hover:bg-hover")}>
      <div className="flex min-w-0 items-center gap-3">
        <RepAvatar
          name={rep.name}
          color={rep.color}
          aria-hidden
          className={cn("transition-opacity duration-quick", !rep.active && "opacity-45")}
        />
        <div className="flex min-w-0 flex-col">
          <span className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onOpen(rep)}
              className={cn(
                "focus-ring min-w-0 truncate rounded-inner text-left text-body font-medium underline decoration-transparent underline-offset-3",
                "transition-colors duration-quick hover:decoration-line-hover",
                rep.active ? "text-fg" : "text-fg-3",
              )}
            >
              {rep.name}
            </button>
            <SignInPill rep={rep} presence={presence} className="shrink-0" />
          </span>
          <span className="truncate text-small text-fg-3">{accessSummary(rep)}</span>
          <PhoneLink rep={rep} className="lg:hidden" />
          <span className="text-small text-fg-3 tabular lg:hidden">
            {rep.plannedVisits} planned, {rep.doneVisits} done
          </span>
        </div>
      </div>
      <PhoneLink rep={rep} className="max-lg:hidden" />
      <span className="text-right font-mono text-small text-fg tabular max-lg:hidden">
        {rep.plannedVisits}
        <span className="sr-only"> visits planned</span>
      </span>
      <span className="text-right font-mono text-small text-fg tabular max-lg:hidden">
        {rep.doneVisits}
        <span className="sr-only"> visits done</span>
      </span>
      <span className="flex justify-end">
        <Switch
          aria-label={`${rep.name} is active`}
          checked={rep.active}
          onCheckedChange={(active) => onActiveChange(rep, active)}
        />
      </span>
      <Menu>
        <MenuTrigger
          render={
            <IconButton label={`Actions for ${rep.name}`} size="sm" hideTooltip>
              <MoreHorizontal aria-hidden />
            </IconButton>
          }
        />
        <MenuContent align="end">
          <MenuItem icon={<Eye aria-hidden />} onClick={() => onOpen(rep)}>
            View activity
          </MenuItem>
          <MenuItem icon={<Pencil aria-hidden />} onClick={() => onEdit(rep)}>
            Edit rep
          </MenuItem>
          {rep.account ? (
            <MenuItem icon={<KeyRound aria-hidden />} onClick={() => onAccess(rep, "reset")}>
              Set new password
            </MenuItem>
          ) : (
            <MenuItem icon={<Smartphone aria-hidden />} onClick={() => onAccess(rep, "grant")}>
              Give a login
            </MenuItem>
          )}
          <MenuSeparator />
          {rep.account && !neverSignedIn ? (
            <MenuItem tone="danger" icon={<UserX aria-hidden />} onClick={() => onRevokeAccess(rep)}>
              Remove login
            </MenuItem>
          ) : null}
          <MenuItem tone="danger" icon={<UserMinus aria-hidden />} onClick={() => onDelete(rep)}>
            {neverSignedIn ? "Withdraw invite" : "Remove from team"}
          </MenuItem>
        </MenuContent>
      </Menu>
    </li>
  );
}

/** The team, one row per rep. */
export function RepList({ reps, ...handlers }: { reps: readonly RepView[] } & Omit<RepRowProps, "rep">) {
  return (
    <ul className="flex flex-col">
      {reps.map((rep) => (
        <RepRow key={rep.id} rep={rep} {...handlers} />
      ))}
    </ul>
  );
}
