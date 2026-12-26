import type { FindMorePhase } from "./find-more-dialog";

/** Dialog states that need a real search to reach, opened with `/leads?find=<name>` in development. */
export const DIALOG_PREVIEWS = {
  searching: { step: "searching" },
  busy: { step: "busy", message: "A lead search is already running. Wait for it to finish, then try again." },
  failed: {
    step: "failed",
    message: "Google did not answer the search, so no leads were added. Try again in a few minutes.",
  },
  done: {
    step: "done",
    result: { requested: 25, added: 25, totalLeads: 425, apiCalls: 0, stoppedBecause: "target_reached" },
  },
  limit: {
    step: "done",
    result: { requested: 200, added: 141, totalLeads: 541, apiCalls: 25, stoppedBecause: "call_budget_reached" },
  },
} satisfies Record<string, FindMorePhase>;

export type DialogPreview = keyof typeof DIALOG_PREVIEWS;

/** @returns The preview named in the URL, or null outside development */
export function readDialogPreview(name: string | null): DialogPreview | null {
  if (process.env.NODE_ENV === "production" || !name || !(name in DIALOG_PREVIEWS)) return null;
  return name as DialogPreview;
}
