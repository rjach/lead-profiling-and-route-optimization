"use client";

import { CloudOff, CloudUpload } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { OutboxStatus } from "./use-stop-outcomes";

/** @returns "1 visit is" or "3 visits are", so the line reads naturally either way */
function countPhrase(waiting: number): string {
  return waiting === 1 ? "1 visit is" : `${waiting} visits are`;
}

/**
 * Says that visits are kept on the phone and not on the server yet, so a rep without a signal knows
 * their taps are safe. Gone once everything has been sent.
 */
export function OutboxBanner({ outbox }: { outbox: OutboxStatus }) {
  if (outbox.waiting === 0) return null;
  const Icon = outbox.offline ? CloudOff : CloudUpload;
  const pronoun = outbox.waiting === 1 ? "It" : "They";
  // Nothing sends in the background: the queue goes when Rounds is open, now or the next time.
  const detail = outbox.offline
    ? `${pronoun} ${outbox.waiting === 1 ? "sends" : "send"} once you have a signal, while Rounds is open or the next time you open it.`
    : `Sending ${outbox.waiting === 1 ? "it" : "them"} now.`;
  return (
    <div role="status" className="flex items-start gap-3 rounded-card bg-warning-subtle px-3.5 py-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-warning-text" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-body text-fg">
          <span className="font-medium">{countPhrase(outbox.waiting)} saved on this phone.</span>{" "}
          <span className="text-fg-2">{detail}</span>
        </p>
        {outbox.offline ? (
          <Button size="sm" className="h-11 w-fit sm:h-7" loading={outbox.sending} onClick={outbox.sendNow}>
            Try sending now
          </Button>
        ) : null}
      </div>
    </div>
  );
}
