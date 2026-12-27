"use client";

import * as React from "react";
import { formatDistanceToNowStrict } from "date-fns";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { cancelRepInvite } from "@/server/invite-actions";
import type { PendingInviteView } from "@/server/types";

const UNREACHABLE = "We could not reach the server. Check your connection and try again.";

function InviteRow({ invite }: { invite: PendingInviteView }) {
  const [withdrawing, startWithdraw] = React.useTransition();
  const withdraw = () =>
    startWithdraw(async () => {
      try {
        const result = await cancelRepInvite(invite.id);
        if (result.ok) toast.success(`Invite to ${invite.name} withdrawn`);
        else toast.error(result.error);
      } catch {
        toast.error(UNREACHABLE);
      }
    });
  return (
    <li className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-fill text-fg-3">
        <Mail className="size-4" strokeWidth={1.5} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body font-medium text-fg">{invite.name}</span>
        {/* Relative time can tick over between the server render and hydration. */}
        <span className="truncate text-caption text-fg-3" suppressHydrationWarning>
          {invite.email} · invited {formatDistanceToNowStrict(new Date(invite.createdAt), { addSuffix: true })}
        </span>
      </span>
      <Button variant="ghost" size="sm" loading={withdrawing} onClick={withdraw}>
        Withdraw
      </Button>
    </li>
  );
}

/** Invites sent and not yet answered. They turn into reps the moment someone accepts. */
export function PendingInvites({ invites }: { invites: readonly PendingInviteView[] }) {
  if (invites.length === 0) return null;
  return (
    <section aria-labelledby="pending-invites" className="flex flex-col gap-1">
      <h2 id="pending-invites" className="text-small font-medium text-fg-2">
        Waiting for an answer
      </h2>
      <ul className="flex flex-col">
        {invites.map((invite) => (
          <InviteRow key={invite.id} invite={invite} />
        ))}
      </ul>
    </section>
  );
}
