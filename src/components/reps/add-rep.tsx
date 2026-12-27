"use client";

import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";

const REPS_PATH = "/reps";
const ADD_REP_PATH = `${REPS_PATH}?new=1`;

/**
 * Opens the add dialog by changing the address, so a link, the palette and the button all share one
 * state. The history API keeps it instant; Next passes the change on to `useSearchParams`.
 */
export function openAddRep(): void {
  window.history.pushState(null, "", ADD_REP_PATH);
}

/** Closes the add dialog without leaving a step in the browser history. */
export function closeAddRep(): void {
  window.history.replaceState(null, "", REPS_PATH);
}

export function AddRepButton() {
  return (
    <Button variant="primary" onClick={openAddRep} leadingIcon={<UserPlus aria-hidden />}>
      Invite rep
    </Button>
  );
}
