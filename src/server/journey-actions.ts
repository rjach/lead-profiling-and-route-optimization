"use server";

import * as journeys from "./data/journeys";
import { attempt, type ActionResult } from "./result";
import type { Day, JourneyView, LatLngPoint } from "./types";

/**
 * Start today's journey from where the rep is, or pick it back up after the app was closed or the
 * journey was ended. A rep may start only their own; an admin anyone's.
 *
 * @param point - The phone's current position
 */
export async function startJourney(repId: string, date: Day, point: LatLngPoint): Promise<ActionResult<JourneyView>> {
  return attempt("start the journey", (user) => journeys.startJourney({ repId, date, point }, user), "signed-in");
}

/** End a journey, so the phone stops sharing its position. */
export async function endJourney(journeyId: string): Promise<ActionResult<JourneyView>> {
  return attempt("end the journey", (user) => journeys.endJourney(journeyId, user), "signed-in");
}
