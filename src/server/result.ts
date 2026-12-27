import type { ZodError } from "zod";

import { getSessionUser } from "./session";

/**
 * Why an action did not go through, for screens that react differently to each:
 * "invalid" input, a "busy" lead search, a record that is "not_found", or
 * something that "failed" on the server.
 */
export type ActionFailureReason = "invalid" | "busy" | "not_found" | "failed";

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

/**
 * Run a mutation and turn anything it throws into a failed result, so a
 * database hiccup reaches the screen as a sentence rather than a crash.
 *
 * @param task - What was being done, to finish "We could not ...", e.g. "save the rep"
 */
export async function attempt<T>(task: string, work: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  // Every server action runs through here, so this one check keeps all of them behind sign-in.
  if (!(await getSessionUser())) return fail(SIGNED_OUT_ERROR);
  try {
    return await work();
  } catch (error) {
    console.error(`Could not ${task}:`, error);
    return fail(`We could not ${task}. Check your connection and try again in a moment.`);
  }
}
