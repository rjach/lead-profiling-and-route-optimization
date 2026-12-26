"use client";

import * as React from "react";
import NumberFlow from "@number-flow/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { NumberField } from "@/components/ui/number-field";
import { toast } from "@/components/ui/toaster";
import { findMoreLeadsAction } from "@/server/lead-actions";
import type { FindMoreLeadsResult, LeadSearchStatus } from "@/server/types";
import { DIALOG_PREVIEWS, type DialogPreview } from "./find-more-previews";

const FORM_ID = "find-more-leads";
const DEFAULT_COUNT = 25;
const QUICK_PICKS = [10, 25, 50] as const;

export type FindMorePhase =
  | { step: "form"; error?: string }
  | { step: "searching" }
  | { step: "busy"; message: string }
  | { step: "failed"; message: string }
  | { step: "done"; result: FindMoreLeadsResult };

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** Says what a request will do and whether it costs anything, for the number typed in. */
function describeCost(count: number | null, status: LeadSearchStatus | null): string {
  if (!status) {
    return "Rounds could not check how many leads are ready at no cost. This may search Google, which is billed per search.";
  }
  const { readyWithoutSearching: ready, openSearches } = status;
  if (ready === 0 && openSearches === 0) {
    return "Every search around the office has been run and every business found is already a lead.";
  }
  if (openSearches === 0) {
    return `${plural(ready, "lead")} can still be added at no cost. After that there are no searches left to run.`;
  }
  if (ready === 0) return "No leads are waiting, so Rounds will search Google, which is billed per search.";
  const isAre = ready === 1 ? "is" : "are";
  if (count !== null && count <= ready) {
    return `${ready} ${isAre} ready now at no cost, so this request will not search Google.`;
  }
  return `${ready} ${isAre} ready now at no cost. Beyond that Rounds searches Google, which is billed per search.`;
}

function describeStop({ stoppedBecause, apiCalls }: FindMoreLeadsResult): string {
  switch (stoppedBecause) {
    case "target_reached":
      return "You got the number you asked for.";
    case "no_more_results":
      return "There is nothing left to find: every search around the office has been run.";
    case "call_budget_reached":
      return `Rounds stopped at ${plural(apiCalls, "Google search", "Google searches")}, the limit for one request. Search again to keep going.`;
    case "search_failed":
      return "A Google search failed, so Rounds stopped early. The leads found before that are saved.";
  }
}

function describeSearches(apiCalls: number): string {
  if (apiCalls === 0) return "Google was not searched, so this cost nothing.";
  return `Rounds ran ${plural(apiCalls, "Google search", "Google searches")}, billed per search.`;
}

/** Counts up from the old total, so the change is seen and not only stated. */
function GrowingTotal({ from, to }: { from: number; to: number }) {
  const [value, setValue] = React.useState(from);
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => setValue(to));
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <NumberFlow value={value} />;
}

function ResultSummary({ result }: { result: FindMoreLeadsResult }) {
  return (
    <div className="flex flex-col gap-3" role="status">
      <p className="flex items-baseline gap-2">
        <span className="font-mono text-display font-medium text-fg tabular">
          <GrowingTotal from={result.totalLeads - result.added} to={result.totalLeads} />
        </span>
        <span className="text-body text-fg-2">leads in total</span>
      </p>
      <div className="flex flex-col gap-1 text-body text-fg-2">
        <p>{describeStop(result)}</p>
        <p>{describeSearches(result.apiCalls)}</p>
      </div>
    </div>
  );
}

function CountForm({
  count,
  onCountChange,
  max,
  status,
  error,
  disabled,
  onSubmit,
}: {
  count: number | null;
  onCountChange: (count: number | null) => void;
  max: number;
  /** Null when it could not be read. */
  status: LeadSearchStatus | null;
  error?: string;
  disabled: boolean;
  onSubmit: () => void;
}) {
  return (
    <form
      id={FORM_ID}
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <Field label="How many leads" error={error} helper={`From 1 to ${max}.`}>
        <NumberField
          value={count}
          onValueChange={onCountChange}
          min={1}
          max={max}
          step={1}
          largeStep={10}
          unit="leads"
          placeholder="25"
          disabled={disabled}
        />
      </Field>
      <div role="group" aria-label="Quick picks" className="flex gap-1.5">
        {QUICK_PICKS.map((pick) => (
          <button
            key={pick}
            type="button"
            aria-pressed={count === pick}
            disabled={disabled}
            onClick={() => onCountChange(pick)}
            className={cn(
              "focus-ring h-8 min-w-12 rounded-control px-3 font-mono text-small tabular transition-[background-color,color,transform] duration-quick ease-out active:scale-[0.97] max-md:h-11 max-md:flex-1",
              "disabled:pointer-events-none disabled:text-fg-disabled",
              count === pick ? "bg-accent-subtle text-accent-text" : "bg-fill text-fg-2 hover:bg-fill-2 hover:text-fg",
            )}
          >
            {pick}
          </button>
        ))}
      </div>
      <p className="min-h-10 text-body text-fg-2" aria-live="polite">
        {disabled
          ? "Adding leads. A Google search can take a minute, and you can close this while it runs."
          : describeCost(count, status)}
      </p>
    </form>
  );
}

const TITLES: Record<Exclude<FindMorePhase["step"], "done">, string> = {
  form: "Find more leads",
  searching: "Find more leads",
  busy: "Another search is running",
  failed: "No leads were added",
};

function titleFor(phase: FindMorePhase): string {
  if (phase.step !== "done") return TITLES[phase.step];
  return phase.result.added === 0 ? "No new leads found" : `${plural(phase.result.added, "lead")} added`;
}

/** Base UI's number field gives no ref to its visible input. */
function findCountInput(): HTMLElement | null {
  return document.getElementById(FORM_ID)?.querySelector<HTMLElement>("input:not([aria-hidden])") ?? null;
}

export interface FindMoreDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Null when it could not be read. */
  status: LeadSearchStatus | null;
  maxPerRequest: number;
  /** Shows the new leads at the top of the table. */
  onShowNew: () => void;
  /** Development only: opens the dialog in a given state for screenshots. */
  preview?: DialogPreview | null;
}

/** Asks for a number of leads, says what it will cost, runs the search and reports what came back. */
export function FindMoreDialog({
  open,
  onOpenChange,
  status,
  maxPerRequest,
  onShowNew,
  preview,
}: FindMoreDialogProps) {
  const [count, setCount] = React.useState<number | null>(DEFAULT_COUNT);
  const [phase, setPhase] = React.useState<FindMorePhase>(preview ? DIALOG_PREVIEWS[preview] : { step: "form" });
  const isOpen = React.useRef(open);
  React.useEffect(() => {
    isOpen.current = open;
  }, [open]);

  const finish = (next: FindMorePhase) => {
    setPhase(next);
    if (isOpen.current) return;
    if (next.step === "done") toast.success(titleFor(next), { description: describeStop(next.result) });
    else if (next.step !== "form") toast.error(titleFor(next), { description: "message" in next ? next.message : undefined });
  };

  const search = async () => {
    if (phase.step === "searching") return;
    if (count === null || !Number.isInteger(count) || count < 1 || count > maxPerRequest) {
      setPhase({ step: "form", error: `Enter a whole number from 1 to ${maxPerRequest}.` });
      return;
    }
    setPhase({ step: "searching" });
    try {
      const answer = await findMoreLeadsAction(count);
      if (answer.ok) finish({ step: "done", result: answer.data });
      else if (answer.reason === "busy") finish({ step: "busy", message: answer.error });
      else if (answer.fieldErrors?.count) finish({ step: "form", error: answer.fieldErrors.count });
      else finish({ step: "failed", message: answer.error });
    } catch {
      finish({ step: "failed", message: "Rounds could not be reached. Check your connection, then try again." });
    }
  };

  const backToForm = () => setPhase({ step: "form" });
  const isForm = phase.step === "form" || phase.step === "searching";

  const footer = isForm ? (
    <>
      <DialogClose render={<Button variant="ghost" className="max-md:h-11" />}>
        {phase.step === "searching" ? "Close" : "Cancel"}
      </DialogClose>
      <Button type="submit" form={FORM_ID} variant="primary" loading={phase.step === "searching"} className="max-md:h-11">
        Find leads
      </Button>
    </>
  ) : phase.step === "done" ? (
    <>
      <Button variant="ghost" onClick={backToForm} className="max-md:h-11">
        Find more
      </Button>
      <Button
        variant="primary"
        className="max-md:h-11"
        onClick={() => {
          if (phase.result.added > 0) onShowNew();
          else onOpenChange(false);
        }}
      >
        {phase.result.added > 0 ? "Show new leads" : "Done"}
      </Button>
    </>
  ) : (
    <>
      <DialogClose render={<Button variant="ghost" className="max-md:h-11" />}>Close</DialogClose>
      <Button variant="primary" onClick={backToForm} className="max-md:h-11">
        Try again
      </Button>
    </>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(nowOpen) => {
        // Start clean next time, but never drop a search that is still running.
        if (!nowOpen && phase.step !== "searching") backToForm();
      }}
    >
      <DialogContent
        title={titleFor(phase)}
        footer={footer}
        // On touch screens focusing the field would raise the keyboard over the explanation.
        initialFocus={(openedBy) => openedBy === "touch" || findCountInput()}
      >
        <div
          key={isForm ? "form" : phase.step}
          className="transition-opacity duration-fast ease-out starting:opacity-0"
        >
          {isForm ? (
            <CountForm
              count={count}
              onCountChange={(next) => {
                setCount(next);
                if (phase.step === "form" && phase.error) backToForm();
              }}
              max={maxPerRequest}
              status={status}
              error={phase.step === "form" ? phase.error : undefined}
              disabled={phase.step === "searching"}
              onSubmit={search}
            />
          ) : phase.step === "done" ? (
            <ResultSummary result={phase.result} />
          ) : (
            <p className="text-body text-fg-2" role="alert">
              {phase.message}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
