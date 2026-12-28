"use server";

import { headers } from "next/headers";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";

import { readAuthSecret, safeNextPath } from "@/lib/auth/config";
import { hashPassword, needsRehash, verifyAgainstDecoy, verifyPassword } from "@/lib/auth/password";
import { createRateLimiter } from "@/lib/auth/rate-limit";
import { signInSchema, signUpSchema } from "@/lib/auth/validation";

import { createUser, findUserByEmail, recordSignIn } from "./data/users";
import { createWorkspace, defaultTeamName } from "./data/workspaces";
import { teamTags } from "./cache-tags";
import * as events from "./notifications/events";
import { endSession, startSession } from "./session";

/** What the sign-in and sign-up forms show after a failed attempt. */
export type AuthFormState = {
  error?: string;
  fieldErrors?: Partial<Record<"name" | "email" | "password", string>>;
  /** Echoed back so the form keeps what was typed. Never the password. */
  values?: { name?: string; email?: string };
};

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;
// Five wrong passwords lock one account for a while; twenty from one address cover password spraying.
const failuresByEmail = createRateLimiter({ limit: 5, windowMs: FIFTEEN_MINUTES });
const failuresByIp = createRateLimiter({ limit: 20, windowMs: FIFTEEN_MINUTES });
const signUpsByIp = createRateLimiter({ limit: 5, windowMs: ONE_HOUR });

const WRONG_CREDENTIALS = "That email and password do not match an account.";
const NOT_CONFIGURED = "Sign-in is not set up on this server yet: AUTH_SECRET is missing from .env.";
const SERVER_ERROR = "Something went wrong on our side. Try again in a moment.";

/** The caller's address, for rate limiting only. Behind a proxy, the first forwarded hop. */
async function clientIp(): Promise<string> {
  const list = await headers();
  return list.get("x-forwarded-for")?.split(",")[0]?.trim() || list.get("x-real-ip") || "unknown";
}

function tooManyTries(seconds: number): string {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `Too many attempts. Wait ${minutes} ${minutes === 1 ? "minute" : "minutes"} and try again.`;
}

function fieldErrorsOf(issues: { path: PropertyKey[]; message: string }[]): AuthFormState["fieldErrors"] {
  const fieldErrors: NonNullable<AuthFormState["fieldErrors"]> = {};
  for (const issue of issues) {
    const field = issue.path[0] as keyof typeof fieldErrors;
    fieldErrors[field] ??= issue.message;
  }
  return fieldErrors;
}

/**
 * Signs in with email and password, then goes to the page the person asked for.
 * Wrong email and wrong password get the same message and take the same time.
 */
export async function signInAction(_previous: AuthFormState, form: FormData): Promise<AuthFormState> {
  const typedEmail = String(form.get("email") ?? "").slice(0, 254);
  const parsed = signInSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error.issues), values: { email: typedEmail } };
  if (!readAuthSecret()) return { error: NOT_CONFIGURED, values: { email: typedEmail } };

  const { email, password } = parsed.data;
  const ip = await clientIp();
  const wait = Math.max(failuresByEmail.retryAfter(email), failuresByIp.retryAfter(ip));
  if (wait > 0) return { error: tooManyTries(wait), values: { email } };

  try {
    const user = await findUserByEmail(email);
    const valid = user ? await verifyPassword(password, user.passwordHash) : await verifyAgainstDecoy(password);
    if (!user || !valid) {
      failuresByEmail.hit(email);
      failuresByIp.hit(ip);
      return { error: WRONG_CREDENTIALS, values: { email } };
    }
    failuresByEmail.reset(email);
    const signIns = await recordSignIn(user.id, needsRehash(user.passwordHash) ? await hashPassword(password) : null);
    await startSession(user);
    const { repId, workspaceId } = user;
    if (user.role === "REP" && workspaceId) {
      // The admin's reps list shows when each rep last signed in, so it must not be served from cache.
      updateTag(teamTags(workspaceId).reps);
      // The admin made this login and is waiting to see it used.
      if (repId && signIns === 1) after(() => events.repFirstSignIn(repId));
    }
  } catch (error) {
    console.error("Sign-in failed:", error);
    return { error: SERVER_ERROR, values: { email } };
  }
  redirect(safeNextPath(form.get("next")));
}

/**
 * Creates an account and signs it in. Anyone may sign up: the account is the admin of a new, empty
 * team, so it never sees another team's leads. Field reps get their logins from their admin instead.
 */
export async function signUpAction(_previous: AuthFormState, form: FormData): Promise<AuthFormState> {
  const values = { name: String(form.get("name") ?? "").slice(0, 60), email: String(form.get("email") ?? "").slice(0, 254) };
  const parsed = signUpSchema.safeParse({ name: form.get("name"), email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error.issues), values };
  if (!readAuthSecret()) return { error: NOT_CONFIGURED, values };

  const ip = await clientIp();
  const wait = signUpsByIp.retryAfter(ip);
  if (wait > 0) return { error: tooManyTries(wait), values };
  signUpsByIp.hit(ip);

  const { name, email, password } = parsed.data;
  try {
    if (await findUserByEmail(email)) {
      return { fieldErrors: { email: "An account with this email already exists. Sign in instead." }, values };
    }
    const passwordHash = await hashPassword(password);
    const workspace = await createWorkspace(defaultTeamName(name));
    const user = await createUser({ email, name, passwordHash, role: "ADMIN", workspaceId: workspace.id });
    await startSession(user);
  } catch (error) {
    // Two sign-ups racing for one email: the unique index rejects the second.
    if ((error as { code?: string }).code === "P2002") {
      return { fieldErrors: { email: "An account with this email already exists. Sign in instead." }, values };
    }
    console.error("Sign-up failed:", error);
    return { error: SERVER_ERROR, values };
  }
  redirect(safeNextPath(form.get("next")));
}

/** Signs out on this browser. The caller reloads to "/" so no signed-in screen stays cached. */
export async function signOutAction(): Promise<void> {
  await endSession();
}
