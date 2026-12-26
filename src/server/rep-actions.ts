"use server";

import { updateTag } from "next/cache";

import { CACHE_TAGS } from "./cache-tags";
import * as reps from "./data/reps";
import { attempt, type ActionResult } from "./result";
import type { RepInput, RepView } from "./types";

async function thenRefreshReps<T>(result: ActionResult<T>): Promise<ActionResult<T>> {
  if (result.ok) updateTag(CACHE_TAGS.reps);
  return result;
}

/**
 * Add a rep.
 *
 * @param input - Name of 2 to 60 characters, optional phone, and a colour hex from `REP_COLORS`
 * @returns The new rep, or field errors keyed by `name`, `phone`, `color`
 */
export async function createRep(input: RepInput): Promise<ActionResult<RepView>> {
  return thenRefreshReps(await attempt("add the rep", () => reps.createRep(input)));
}

/**
 * Change a rep's name, phone and colour.
 *
 * @returns The rep's id, or field errors keyed by `name`, `phone`, `color`
 */
export async function updateRep(id: string, input: RepInput): Promise<ActionResult<{ id: string }>> {
  return thenRefreshReps(await attempt("save the rep", () => reps.updateRep(id, input)));
}

/** Switch a rep on or off. An inactive rep cannot be put on a new plan and gets no visits in a replan. */
export async function setRepActive(id: string, active: boolean): Promise<ActionResult<{ id: string }>> {
  return thenRefreshReps(await attempt("update the rep", () => reps.setRepActive(id, active)));
}

/** Delete a rep. Plans they were on keep their routes and show "Removed rep". */
export async function deleteRep(id: string): Promise<ActionResult<{ id: string }>> {
  return thenRefreshReps(await attempt("delete the rep", () => reps.deleteRep(id)));
}

/** Add three sample reps. Only works while the team is empty. */
export async function addSampleReps(): Promise<ActionResult<{ added: number }>> {
  return thenRefreshReps(await attempt("add the sample reps", () => reps.addSampleReps()));
}
