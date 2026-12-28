"use client";

import * as React from "react";
import { addDays, addMonths, addYears, isWeekend, nextMonday } from "date-fns";
import { CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toaster";
import { officeToday } from "@/server/dates";
import { deleteFollowUp, setFollowUp } from "@/server/follow-up-actions";
import type { ActionResult } from "@/server/result";
import type { FollowUpView } from "@/server/types";
import { fromLocalDate, shortDay, toLocalDate } from "./follow-up-format";
import { useFollowUps } from "./follow-ups-context";

const NOTE_MAX_LENGTH = 500;
const OFFLINE_ERROR = "Check your connection and try again.";

const onWorkingDay = (date: Date) => (isWeekend(date) ? nextMonday(date) : date);

const QUICK_PICKS: { label: string; from: (today: Date) => Date }[] = [
  { label: "1 week", from: (today) => onWorkingDay(addDays(today, 7)) },
  { label: "2 weeks", from: (today) => onWorkingDay(addDays(today, 14)) },
  { label: "1 month", from: (today) => onWorkingDay(addMonths(today, 1)) },
];

interface FollowUpFormProps {
  leadId: string;
  leadName: string;
  repId: string;
  existing: FollowUpView | undefined;
  onClose: () => void;
}

function FollowUpForm({ leadId, leadName, repId, existing, onClose }: FollowUpFormProps) {
  const formId = React.useId();
  const [today] = React.useState(() => toLocalDate(officeToday()));
  const [date, setDate] = React.useState(() =>
    existing ? toLocalDate(existing.dueDate) : QUICK_PICKS[0].from(today),
  );
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState<"save" | "remove" | null>(null);

  const run = async (kind: "save" | "remove", work: () => Promise<ActionResult<unknown>>, done: string) => {
    if (pending) return;
    setPending(kind);
    setError(null);
    const failure = await work().then(
      (result) => (result.ok ? null : result.error),
      () => OFFLINE_ERROR,
    );
    setPending(null);
    if (failure) return setError(failure);
    toast.success(done);
    onClose();
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const note = String(new FormData(event.currentTarget).get("note") ?? "");
    const dueDate = fromLocalDate(date);
    void run("save", () => setFollowUp({ leadId, repId, dueDate, note }), `Follow-up set for ${shortDay(dueDate)}`);
  };

  return (
    <DialogContent
      title={existing ? "Change follow-up" : "Follow up"}
      description={leadName}
      size="sm"
      footer={
        <>
          {existing ? (
            <Button
              variant="ghost"
              className="mr-auto"
              loading={pending === "remove"}
              onClick={() => void run("remove", () => deleteFollowUp(existing.id), "Follow-up removed")}
            >
              Remove
            </Button>
          ) : null}
          <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
          <Button type="submit" form={formId} variant="primary" loading={pending === "save"}>
            Save follow-up
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Field label="Go back on" error={error ?? undefined}>
            <DatePicker
              value={date}
              onValueChange={setDate}
              today={today}
              min={addDays(today, 1)}
              max={addYears(today, 1)}
              disableWeekends
            />
          </Field>
          <div role="group" aria-label="Quick picks" className="flex gap-1.5">
            {QUICK_PICKS.map(({ label, from }) => (
              <Button key={label} size="sm" className="h-11 sm:h-7" onClick={() => setDate(from(today))}>
                {label}
              </Button>
            ))}
          </div>
        </div>
        <Field label="Note" optional>
          <Textarea
            name="note"
            rows={3}
            maxLength={NOTE_MAX_LENGTH}
            defaultValue={existing?.note ?? ""}
            placeholder="Bring carton samples. Ask for the owner."
          />
        </Field>
      </form>
    </DialogContent>
  );
}

interface FollowUpButtonProps {
  leadId: string;
  leadName: string;
  /** The rep who goes back. */
  repId: string;
  className?: string;
}

/** Books a return visit on a later day. Shows the day once there is one, and opens it to change. */
export function FollowUpButton({ leadId, leadName, repId, className }: FollowUpButtonProps) {
  const [open, setOpen] = React.useState(false);
  const existing = useFollowUps().find((followUp) => followUp.leadId === leadId);
  const label = existing ? `Follow up ${shortDay(existing.dueDate)}` : "Follow up";
  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        className={className}
        leadingIcon={<CalendarClock aria-hidden />}
        aria-label={`${label}, ${leadName}`}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <FollowUpForm leadId={leadId} leadName={leadName} repId={repId} existing={existing} onClose={() => setOpen(false)} />
      </Dialog>
    </>
  );
}
