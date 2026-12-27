"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, CircleCheck, CircleX, Undo2 } from "lucide-react";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { answerRepInvite } from "@/server/invite-actions";
import type { InviteStatus } from "@/server/types";

const UNREACHABLE = "We could not reach the server. Check your connection and try again.";

const CLOSED: Record<Exclude<InviteStatus, "PENDING">, { icon: React.ReactNode; text: string }> = {
  ACCEPTED: { icon: <CircleCheck strokeWidth={1.5} />, text: "You joined this team" },
  DECLINED: { icon: <CircleX strokeWidth={1.5} />, text: "You declined" },
  CANCELLED: { icon: <Undo2 strokeWidth={1.5} />, text: "No longer open" },
};

/**
 * Accept and Decline on a team invite in the inbox, or what became of it. Accepting asks first,
 * because it moves this account onto the other team as a rep.
 */
export function InviteAnswer({ inviteId, status, teamLabel }: { inviteId: string; status: InviteStatus; teamLabel: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = React.useState(false);
  const [declining, startDecline] = React.useTransition();

  if (status !== "PENDING") {
    const closed = CLOSED[status];
    return (
      <p className="flex items-center gap-1.5 text-small text-fg-3 [&_svg]:size-4">
        {closed.icon}
        {closed.text}
      </p>
    );
  }

  const answer = async (accept: boolean) => {
    try {
      const result = await answerRepInvite(inviteId, accept);
      if (!result.ok) {
        toast.error(result.error);
        router.refresh();
        return;
      }
      if (!result.data.accepted) {
        toast.success("Invite declined");
        router.refresh();
        return;
      }
      toast.success("You joined the team", { description: "Opening your routes." });
      // The action set a new session cookie, so a refresh brings the whole shell over to the rep view.
      router.push("/");
      router.refresh();
    } catch {
      toast.error(UNREACHABLE);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button variant="primary" size="sm" leadingIcon={<Check strokeWidth={1.5} />} onClick={() => setConfirming(true)}>
          Accept
        </Button>
        <Button variant="ghost" size="sm" loading={declining} onClick={() => startDecline(() => answer(false))}>
          Decline
        </Button>
      </div>
      <AlertDialog
        open={confirming}
        onOpenChange={setConfirming}
        tone="default"
        title={`Join ${teamLabel} as a rep?`}
        description="You will see the routes your admin plans for you and mark each visit. Your own team in Rounds closes, which only works while it has no reps, leads or plans."
        confirmLabel="Join team"
        onConfirm={() => answer(true)}
      />
    </>
  );
}
