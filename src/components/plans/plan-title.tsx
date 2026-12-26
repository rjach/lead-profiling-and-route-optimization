"use client";

import * as React from "react";
import { Tooltip } from "@/components/ui/tooltip";
import { toast } from "@/components/ui/toaster";
import { renamePlan } from "@/server/plan-actions";

const NAME_MAX_LENGTH = 80;

/** The plan's name in the header. Click it to rename: Enter or leaving saves, Escape puts it back. */
export function PlanTitle({ planId, name }: { planId: string; name: string }) {
  const [shownName, showName] = React.useOptimistic(name);
  const [editing, setEditing] = React.useState(false);
  const cancelled = React.useRef(false);

  const save = (typed: string) => {
    const next = typed.trim();
    if (next === "" || next === name) return;
    React.startTransition(async () => {
      showName(next);
      try {
        const result = await renamePlan(planId, next);
        if (!result.ok) toast.error("The name was not saved", { description: result.error });
      } catch {
        toast.error("The name was not saved", { description: "Check your connection and try again." });
      }
    });
  };

  if (editing) {
    return (
      <input
        aria-label="Plan name"
        defaultValue={shownName}
        maxLength={NAME_MAX_LENGTH}
        placeholder="First week of January"
        autoComplete="off"
        autoFocus
        onFocus={(event) => event.currentTarget.select()}
        onBlur={(event) => {
          if (!cancelled.current) save(event.currentTarget.value);
          setEditing(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key !== "Escape") return;
          cancelled.current = true;
          event.currentTarget.blur();
        }}
        className="field-sizing-content h-7 max-w-full min-w-24 rounded-inner bg-fill px-1.5 font-semibold text-fg outline-2 -outline-offset-2 outline-ring"
      />
    );
  }
  return (
    <Tooltip content="Rename">
      <button
        type="button"
        onClick={() => {
          cancelled.current = false;
          setEditing(true);
        }}
        className="block h-7 max-w-full truncate rounded-inner px-1.5 font-semibold transition-colors duration-quick outline-none hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        {shownName}
      </button>
    </Tooltip>
  );
}
