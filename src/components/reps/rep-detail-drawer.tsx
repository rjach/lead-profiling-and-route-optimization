"use client";

import * as React from "react";
import { format, formatDistanceToNowStrict } from "date-fns";
import { KeyRound, Smartphone, UserMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyField } from "@/components/ui/copy-button";
import { cn } from "@/components/ui/cn";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { activeAgo } from "@/lib/presence";
import type { RepView, TeamPresence } from "@/server/types";
import type { AccessMode } from "./rep-access-dialog";
import { RepAvatar } from "./rep-avatar";

const DATE_TIME = "d MMM yyyy, h:mm a";

const when = (iso: string) => format(new Date(iso), DATE_TIME);
const ago = (iso: string) => formatDistanceToNowStrict(new Date(iso), { addSuffix: true });

/** The rep's login in one word, for the line under their name. */
export type SignInState = "none" | "waiting" | "active";

export function signInState(rep: RepView): SignInState {
  if (!rep.account) return "none";
  return rep.account.lastSignInAt ? "active" : "waiting";
}

const STATE_STYLE: Record<SignInState, string> = {
  none: "bg-fill text-fg-3",
  waiting: "bg-warning-subtle text-warning-text",
  active: "bg-success-subtle text-success-text",
};

const STATE_LABEL: Record<SignInState, string> = {
  none: "No login",
  waiting: "Not signed in yet",
  active: "Signed in",
};

const PILL_CLASS = "inline-flex h-5 items-center gap-1.5 rounded-full px-2 text-caption font-medium whitespace-nowrap";

/** The rep's last activity in words: "Online", "Active 5 min ago", or null before they ever were. */
export function presenceLabel(rep: RepView, presence: TeamPresence | undefined): { online: boolean; text: string } | null {
  const seen = presence?.byRep[rep.id];
  if (!presence || !seen?.lastActiveAt) return null;
  if (seen.online) return { online: true, text: "Online" };
  // Measured against the server's clock, so the server and the browser render the same words.
  return { online: false, text: `Active ${activeAgo(new Date(seen.lastActiveAt), new Date(presence.checkedAt))}` };
}

/**
 * A small pill saying whether the rep uses their login: online now with a green dot, when they
 * were last active, or that they have not signed in yet.
 */
export function SignInPill({ rep, presence, className }: { rep: RepView; presence?: TeamPresence; className?: string }) {
  const state = signInState(rep);
  const seen = state === "active" ? presenceLabel(rep, presence) : null;
  if (seen) {
    return (
      <span className={cn(PILL_CLASS, seen.online ? STATE_STYLE.active : "bg-fill text-fg-2", className)}>
        <span aria-hidden className={cn("size-1.5 rounded-full", seen.online ? "bg-success-text" : "bg-fg-3")} />
        {seen.text}
      </span>
    );
  }
  return <span className={cn(PILL_CLASS, STATE_STYLE[state], className)}>{STATE_LABEL[state]}</span>;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-small text-fg-2">{label}</dt>
      <dd className="text-right text-small text-fg">{children}</dd>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-small font-medium text-fg-3">{title}</h3>
      <dl className="flex flex-col">{children}</dl>
    </section>
  );
}

const Mono = ({ children }: { children: React.ReactNode }) => <span className="font-mono tabular">{children}</span>;

/** Timestamps are read in the browser's time zone, so they render after mount to match it. */
function useMounted(): boolean {
  return React.useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
}

function SignInDetails({ rep, presence }: { rep: RepView; presence?: TeamPresence }) {
  const { account } = rep;
  const seen = presence?.byRep[rep.id];
  if (!account) {
    return (
      <Group title="Sign-in">
        <p className="py-2.5 text-small text-fg-2">This rep has no login, so they cannot open their routes on a phone.</p>
      </Group>
    );
  }
  return (
    <Group title="Sign-in">
      <div className="py-2.5">
        <CopyField value={account.email} label="sign-in email" />
      </div>
      <Row label="Login made">{when(account.createdAt)}</Row>
      <Row label="Last signed in">
        {account.lastSignInAt ? (
          <>
            {when(account.lastSignInAt)}
            <span className="block text-caption text-fg-3">{ago(account.lastSignInAt)}</span>
          </>
        ) : (
          <span className="text-warning-text">Never</span>
        )}
      </Row>
      <Row label="Last active">
        {presence && seen?.online ? (
          <span className="text-success-text">Online now</span>
        ) : presence && seen?.lastActiveAt ? (
          <>
            {when(seen.lastActiveAt)}
            <span className="block text-caption text-fg-3">{activeAgo(new Date(seen.lastActiveAt), new Date(presence.checkedAt))}</span>
          </>
        ) : (
          <span className="text-fg-3">Not yet</span>
        )}
      </Row>
      <Row label="Times signed in">
        <Mono>{account.signInCount}</Mono>
      </Row>
    </Group>
  );
}

function RoadDetails({ rep }: { rep: RepView }) {
  const journey = rep.lastJourney;
  return (
    <Group title="On the road">
      {journey ? (
        <>
          <Row label="Last day out">{when(journey.startedAt)}</Row>
          <Row label="Phone last seen">
            {when(journey.lastSeenAt)}
            <span className="block text-caption text-fg-3">{ago(journey.lastSeenAt)}</span>
          </Row>
          <Row label="Day ended">{journey.endedAt ? when(journey.endedAt) : <span className="text-success-text">Still out</span>}</Row>
        </>
      ) : (
        <p className="py-2.5 text-small text-fg-2">They have not started a day in the app yet.</p>
      )}
    </Group>
  );
}

export interface RepDetailDrawerProps {
  rep: RepView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAccess: (rep: RepView, mode: AccessMode) => void;
  onRemove: (rep: RepView) => void;
  presence?: TeamPresence;
}

/**
 * Everything an admin checks on one rep: whether and when they last signed in, their last day on the
 * road, and how their visits went. Actions on the login and the team sit in the footer.
 */
export function RepDetailDrawer({ rep, open, onOpenChange, onAccess, onRemove, presence }: RepDetailDrawerProps) {
  const mounted = useMounted();
  const neverSignedIn = signInState(rep) === "waiting";
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        title={rep.name}
        description={rep.active ? "Active. Put on new plans." : "Switched off. Left out of new plans."}
        footer={
          <>
            <Button
              variant="danger-ghost"
              leadingIcon={<UserMinus strokeWidth={1.5} />}
              onClick={() => onRemove(rep)}
            >
              {neverSignedIn ? "Withdraw invite" : "Remove from team"}
            </Button>
            {rep.account ? (
              <Button leadingIcon={<KeyRound strokeWidth={1.5} />} onClick={() => onAccess(rep, "reset")}>
                Set new password
              </Button>
            ) : (
              <Button leadingIcon={<Smartphone strokeWidth={1.5} />} onClick={() => onAccess(rep, "grant")}>
                Give a login
              </Button>
            )}
          </>
        }
      >
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <RepAvatar name={rep.name} color={rep.color} aria-hidden />
            <div className="flex min-w-0 flex-col gap-1">
              <SignInPill rep={rep} presence={presence} className="w-fit" />
              {rep.phone ? <span className="font-mono text-small text-fg-2 tabular">{rep.phone}</span> : null}
            </div>
          </div>
          {mounted ? (
            <>
              <SignInDetails rep={rep} presence={presence} />
              <RoadDetails rep={rep} />
            </>
          ) : null}
          <Group title="Visits, across all plans">
            <Row label="Still planned">
              <Mono>{rep.plannedVisits}</Mono>
            </Row>
            <Row label="Visited">
              <Mono>{rep.doneVisits}</Mono>
            </Row>
            <Row label="Skipped or not interested">
              <Mono>{rep.closedVisits}</Mono>
            </Row>
          </Group>
          {mounted ? <p className="text-caption text-fg-3">On the team since {when(rep.createdAt)}.</p> : null}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
