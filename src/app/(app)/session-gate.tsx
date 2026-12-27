import { redirect } from "next/navigation";

import { LOGIN_PATH } from "@/lib/auth/config";
import type { SessionUser } from "@/lib/auth/config";

/**
 * Sends a revoked or deleted account to sign-in. The proxy only checks the token itself, so a
 * token that is still in date but no longer matches an account is caught here.
 */
export async function SessionGate({ userPromise }: { userPromise: Promise<SessionUser | null> }) {
  if (!(await userPromise)) redirect(`${LOGIN_PATH}?expired=1`);
  return null;
}
