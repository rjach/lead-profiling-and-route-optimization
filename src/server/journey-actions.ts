"use server";

import { updateTag } from "next/cache";
import { after } from "next/server";

import { teamTags } from "./cache-tags";
import * as journeys from "./data/journeys";
import * as events from "./notifications/events";
import { attempt, type ActionResult } from "./result";
import type { Day, JourneyView, LatLngPoint } from "./types";

/**
 * Refreshes the reps list, which shows each rep's day on the road, and tells the admins after the
 * response, so a slow push never holds up the rep's tap.
 */
function tellAdmins(workspaceId: string): journeys.JourneyHooks {
  return {
    onStateChange: (repId, change, at) => {
      updateTag(teamTags(workspaceId).reps);
      after(() => (change === "started" ? events.repHeadedOut(repId, at) : events.repEndedDay(repId, at)));
    },
  };
}

/**
 * Start today's journey from where the rep is, or pick it back up after the app was closed or the
 * journey was ended. A rep may start only their own; an admin anyone's.
 *
 * @param point - The phone's current position
 */
export async function startJourney(repId: string, date: Day, point: LatLngPoint): Promise<ActionResult<JourneyView>> {
  return attempt("start the journey", (user) => journeys.startJourney({ repId, date, point }, user, tellAdmins(user.workspaceId)), "signed-in");
}

/** End a journey, so the phone stops sharing its position. */
export async function endJourney(journeyId: string): Promise<ActionResult<JourneyView>> {
  return attempt("end the journey", (user) => journeys.endJourney(journeyId, user, tellAdmins(user.workspaceId)), "signed-in");
}
