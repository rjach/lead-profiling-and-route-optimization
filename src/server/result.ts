import type { ZodError } from "zod";

import { hasTeam, type SessionUser, type TeamUser } from "@/lib/auth/config";

import { getSessionUser } from "./session";

/**
 * Why an action did not go through, for screens that react differently to each:
 * "invalid" input, a "busy" lead search, a record that is "not_found", or
 * something that "failed" on the server.
 */
export type ActionFailureReason = "invalid" | "busy" | "not_found" | "forbidden" | "failed";

/**
 * What every server action returns. `error` is written for a sales manager.
 * `fieldErrors` is keyed by the input's field name.
 */
export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string>; reason?: ActionFailureReason };

type Failure = Extract<ActionResult<never>, { ok: false }>;

/** @returns A successful result carrying `data` */
export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

/**
 * @param error - What happened and what to do, in plain words
 * @param reason - Lets a screen tell the kinds of failure apart
 * @param fieldErrors - Messages keyed by field name
 * @returns A failed result
 */
export function fail(
  error: string,
  reason: ActionFailureReason = "failed",
  fieldErrors?: Record<string, string>,
): Failure {
  return { ok: false, error, reason, ...(fieldErrors ? { fieldErrors } : {}) };
}

const SIGNED_OUT_ERROR = "Your session has ended. Sign in again, then retry.";
const ADMIN_ONLY_ERROR = "Only an admin can do this. Ask your admin if something needs changing.";
const NO_TEAM_ERROR = "Your login is not linked to a rep yet. Ask your admin to give you app access from the Reps screen.";

/** Who may run an action: admins only (the default), or anyone signed in. */
export type ActionAccess = "admin" | "signed-in";
const FORM_ERROR = "Some details need fixing. Check the marked fields and try again.";

/**
 * Turn a zod error into a failed result.
 *
 * @returns Field errors keyed by the top-level field, first message per field
 */
export function failFromZod(error: ZodError): Failure {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    if (!(field in fieldErrors)) fieldErrors[field] = issue.message;
  }
  const messages = Object.values(fieldErrors);
  return fail(messages.length === 1 ? messages[0] : FORM_ERROR, "invalid", fieldErrors);
}

/** @returns A failed result for someone who is signed in but may not do this */
export function forbidden(message = ADMIN_ONLY_ERROR): Failure {
  return fail(message, "forbidden");
}

/**
 * Run a mutation and turn anything it throws into a failed result, so a
 * database hiccup reaches the screen as a sentence rather than a crash.
 *
 * @param task - What was being done, to finish "We could not ...", e.g. "save the rep"
 * @param work - Gets the signed-in person and their team, for actions that check what they own
 * @param access - Admin-only unless an action is meant for reps too, so a new action is safe by default
 */
export async function attempt<T>(
  task: string,
  work: (user: TeamUser) => Promise<ActionResult<T>>,
  access: ActionAccess = "admin",
): Promise<ActionResult<T>> {
  // Every server action runs through here, so this one check keeps all of them behind sign-in.
  const user = await getSessionUser();
  if (!user) return fail(SIGNED_OUT_ERROR);
  if (access === "admin" && user.role !== "ADMIN") return forbidden();
  // Every read and write is scoped to the team, so someone without one has nothing to act on.
  if (!hasTeam(user)) return forbidden(NO_TEAM_ERROR);
  try {
    return await work(user);
  } catch (error) {
    console.error(`Could not ${task}:`, error);
    return fail(`We could not ${task}. Check your connection and try again in a moment.`);
  }
}

/**
 * Like `attempt`, for the few actions any signed-in account may run whether or not it is on a
 * team yet, such as answering a team invite.
 */
export async function attemptAsAccount<T>(task: string, work: (user: SessionUser) => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  const user = await getSessionUser();
  if (!user) return fail(SIGNED_OUT_ERROR);
  try {
    return await work(user);
  } catch (error) {
    console.error(`Could not ${task}:`, error);
    return fail(`We could not ${task}. Check your connection and try again in a moment.`);
  }
}
