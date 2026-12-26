"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { CalendarPlus } from "lucide-react";
import { COMMAND_IDS, useRegisterCommands } from "@/components/shell";
import { Button } from "@/components/ui/button";
import type { RepView } from "@/server/types";
import { NewPlanDialog } from "./new-plan-dialog";

const NEW_PLAN_URL = "/plans?new=1";
const PLANS_URL = "/plans";

// The dialog is a state of this page, so opening it only changes the URL.
const openNewPlan = () => window.history.pushState(null, "", NEW_PLAN_URL);
const closeNewPlan = () => window.history.replaceState(null, "", PLANS_URL);

export function NewPlanButton() {
  return (
    <Button variant="primary" onClick={openNewPlan}>
      New plan
    </Button>
  );
}

/** Opens the new plan form from `?new=1`, the page's buttons and the command palette. */
export function NewPlanLauncher({ reps }: { reps: readonly RepView[] }) {
  const isOpen = useSearchParams().get("new") === "1";
  const commands = React.useMemo(
    () => [{ id: COMMAND_IDS.newPlan, label: "New plan", icon: CalendarPlus, run: openNewPlan }],
    [],
  );
  useRegisterCommands(commands);
  return <NewPlanDialog reps={reps} open={isOpen} onOpenChange={(open) => (open ? openNewPlan() : closeNewPlan())} />;
}
