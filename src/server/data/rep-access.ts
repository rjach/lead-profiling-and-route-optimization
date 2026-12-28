import { z } from "zod";

import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/lib/auth/config";
import { hashPassword } from "@/lib/auth/password";
import { resolveRole } from "@/lib/auth/roles";
import { db } from "@/lib/db";

import { isObjectId } from "../dates";
import { fail, failFromZod, ok, type ActionResult } from "../result";
import type { NewRepLogin } from "../types";
import { freeColor, removeRepLogins, repInputSchema } from "./reps";

const MISSING_REP = "That rep no longer exists. Refresh the page to see the current team.";

const email = z
  .string("Enter the rep's email address.")
  .trim()
  .toLowerCase()
  .min(1, "Enter the rep's email address.")
  .max(254, "That email address is too long.")
  .pipe(z.email("Enter an email address like rep@yourcompany.com."));

const password = z
  .string("Choose a password for the rep.")
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(PASSWORD_MAX_LENGTH, `Use at most ${PASSWORD_MAX_LENGTH} characters.`);

const grantSchema = z.object({
  repId: z.string().refine(isObjectId, MISSING_REP),
  email,
  password: z.preprocess((value) => (value === "" ? undefined : value), password.optional()),
});

/**
 * Give a rep a login, so they can open their own route on their phone.
 *
 * A new email gets a new REP account in the rep's team, with the password given. An email whose rep
 * account is not linked to anyone, and is in no other team, is linked instead and keeps its password.
 *
 * @returns The email the rep signs in with, or field errors keyed by `email` and `password`
 */
export async function grantRepAccess(
  workspaceId: string,
  input: unknown,
): Promise<ActionResult<{ email: string; linked: boolean }>> {
  const parsed = grantSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { repId } = parsed.data;

  const [rep, existingLogin, sameEmail] = await Promise.all([
    db.salesRep.findFirst({ where: { id: repId, workspaceId }, select: { name: true } }),
    db.user.findFirst({ where: { repId }, select: { id: true } }),
    db.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true, role: true, repId: true, workspaceId: true },
    }),
  ]);
  if (!rep) return fail(MISSING_REP, "not_found");
  if (existingLogin) return fail(`${rep.name} already has app access. Reset their password instead.`, "invalid");

  if (sameEmail) {
    if (resolveRole(sameEmail.role) === "ADMIN") {
      const message = "This email belongs to an admin. Use a different address for the rep.";
      return fail(message, "invalid", { email: message });
    }
    const inAnotherTeam = sameEmail.workspaceId && sameEmail.workspaceId !== workspaceId;
    if (sameEmail.repId || inAnotherTeam) {
      const message = "This email is already linked to another rep.";
      return fail(message, "invalid", { email: message });
    }
    // Raising the version signs the account out, so its next session carries the link.
    await db.user.update({
      where: { id: sameEmail.id },
      data: { repId, workspaceId, sessionVersion: { increment: 1 } },
    });
    return ok({ email: parsed.data.email, linked: true });
  }

  if (!parsed.data.password) {
    const message = `Choose a password of at least ${PASSWORD_MIN_LENGTH} characters for the rep.`;
    return fail(message, "invalid", { password: message });
  }
  await db.user.create({
    data: {
      email: parsed.data.email,
      name: rep.name,
      passwordHash: await hashPassword(parsed.data.password),
      role: "REP",
      repId,
      workspaceId,
    },
  });
  return ok({ email: parsed.data.email, linked: false });
}

const newRepSchema = z.object({
  name: repInputSchema.shape.name,
  phone: repInputSchema.shape.phone,
  email,
  password,
});

const EMAIL_TAKEN = "This email already has a Rounds account. Give the rep an email of their own.";

/**
 * Adds a rep to the team with a login of their own, in one step. The admin chooses the email and
 * password and passes them on; the rep signs in with them and lands in this team straight away, with
 * no invite to accept. A rep account can only see its own routes and record visits.
 *
 * @returns The new rep and the email they sign in with, or field errors keyed by `name`, `phone`,
 *   `email` and `password`
 */
export async function createRepWithLogin(workspaceId: string, input: unknown): Promise<ActionResult<NewRepLogin>> {
  const parsed = newRepSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { name, phone, email: address, password: chosen } = parsed.data;
  if (await db.user.findUnique({ where: { email: address }, select: { id: true } })) {
    return fail(EMAIL_TAKEN, "invalid", { email: EMAIL_TAKEN });
  }
  const rep = await db.salesRep.create({
    data: { workspaceId, name, phone, color: await freeColor(workspaceId), active: true },
  });
  try {
    await db.user.create({
      data: { email: address, name, passwordHash: await hashPassword(chosen), role: "REP", repId: rep.id, workspaceId },
    });
  } catch (error) {
    // Undo the rep, so a failed login (such as the same email sent twice at once) leaves no half-made rep.
    await db.salesRep.delete({ where: { id: rep.id } }).catch(() => undefined);
    const duplicate = (error as { code?: string }).code === "P2002";
    if (duplicate) return fail(EMAIL_TAKEN, "invalid", { email: EMAIL_TAKEN });
    throw error;
  }
  return ok({ repId: rep.id, name, email: address });
}

/** Give a rep a new password. Signs them out on every device. */
export async function resetRepPassword(
  workspaceId: string,
  repId: unknown,
  newPassword: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = password.safeParse(newPassword);
  if (!parsed.success) {
    const message = parsed.error.issues[0].message;
    return fail(message, "invalid", { password: message });
  }
  if (!isObjectId(repId)) return fail(MISSING_REP, "not_found");
  const changed = await db.user.updateMany({
    where: { repId, workspaceId },
    data: { passwordHash: await hashPassword(parsed.data), sessionVersion: { increment: 1 } },
  });
  return changed.count === 0 ? fail("This rep has no app access to reset.", "not_found") : ok({ id: repId });
}

/** Take a rep's login away. Their plans and visits stay. */
export async function revokeRepAccess(workspaceId: string, repId: unknown): Promise<ActionResult<{ id: string }>> {
  if (!isObjectId(repId)) return fail(MISSING_REP, "not_found");
  if ((await db.salesRep.count({ where: { id: repId, workspaceId } })) === 0) return fail(MISSING_REP, "not_found");
  const removed = await removeRepLogins(repId);
  return removed === 0 ? fail("This rep has no app access to remove.", "not_found") : ok({ id: repId });
}
