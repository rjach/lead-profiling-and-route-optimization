"use client";

import * as React from "react";
import { Phone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast, toastUndo } from "@/components/ui/toaster";
import { setFollowUpDone } from "@/server/follow-up-actions";
import type { Day, FollowUpView } from "@/server/types";
import { shortDay } from "./follow-up-format";

const BUTTON_SIZE = "h-11 sm:h-8";

async function saveDone(followUp: FollowUpView, done: boolean): Promise<void> {
  const error = await setFollowUpDone(followUp.id, done).then(
    (result) => (result.ok ? null : result.error),
    () => "Check your connection and try again.",
  );
  if (error) {
    toast.error(`${followUp.leadName} was not saved`, { description: error });
    return;
  }
  if (done) toastUndo(`Followed up with ${followUp.leadName}`, { onUndo: () => void saveDone(followUp, false) });
}

function FollowUpRow({ followUp, today, showRep }: { followUp: FollowUpView; today: Day; showRep: boolean }) {
  const { leadName, address, phone, note, rep, dueDate } = followUp;
  const [saving, startSaving] = React.useTransition();
  const isLate = dueDate < today;
  const when = dueDate === today ? "Today" : shortDay(dueDate);
  return (
    <li className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-body font-medium break-words text-fg">{leadName}</span>
          <Badge variant={isLate ? "warning" : dueDate === today ? "info" : "neutral"}>
            {isLate ? `Late, was due ${when}` : when}
          </Badge>
        </p>
        <p className="line-clamp-2 text-small text-fg-3">{showRep ? rep.name : address}</p>
        {note ? <p className="text-small break-words whitespace-pre-line text-fg-2">{note}</p> : null}
      </div>
      <div className="flex shrink-0 gap-2">
        {phone ? (
          <Button
            className={BUTTON_SIZE}
            nativeButton={false}
            leadingIcon={<Phone aria-hidden />}
            render={<a href={`tel:${phone.replace(/[^\d+]/g, "")}`} aria-label={`Call ${leadName}, ${phone}`} />}
          >
            Call
          </Button>
        ) : null}
        <Button
          className={BUTTON_SIZE}
          loading={saving}
          aria-label={`Mark follow-up with ${leadName} done`}
          onClick={() => startSaving(() => saveDone(followUp, true))}
        >
          Done
        </Button>
      </div>
    </li>
  );
}

interface FollowUpListProps {
  followUps: FollowUpView[];
  today: Day;
  /** Name the rep on each row, for a list that mixes reps. The address shows otherwise. */
  showRep?: boolean;
  className?: string;
}

/** Follow-ups to get done. Renders nothing when there are none. */
export function FollowUpList({ followUps, today, showRep = false, className }: FollowUpListProps) {
  if (followUps.length === 0) return null;
  return (
    <section aria-label="Follow-ups" className={className}>
      <h2 className="text-title font-semibold text-fg">Follow-ups</h2>
      <ul className="flex flex-col">
        {followUps.map((followUp) => (
          <FollowUpRow key={followUp.id} followUp={followUp} today={today} showRep={showRep} />
        ))}
      </ul>
    </section>
  );
}
